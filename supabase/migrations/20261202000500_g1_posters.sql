begin;

alter table public.events add column approved_poster_path text;

create function public.g1_bind_original(event_id uuid, object_name text) returns uuid
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  target uuid;
begin
  select e.id into target from public.events e where e.id = event_id
    and e.organizer_id = actor_id and e.data_scope = 'live' and e.review_status in ('draft','rejected')
    for update;
  if target is null or split_part(object_name,'/',1) <> target::text
    or not public.g1_can_upload_original(object_name) or not exists (
      select 1 from storage.objects o where o.bucket_id = 'event-poster-originals' and o.name = object_name
    ) then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  update public.events set poster_path=object_name, approved_poster_path=null where id=target;
  return target;
end;
$$;

create function public.g1_review_poster(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  result jsonb;
begin
  if not exists (select 1 from public.profiles where id=actor_id and role='admin') then
    raise sqlstate 'PT403' using message='FORBIDDEN';
  end if;
  select jsonb_build_object('path',e.poster_path,'version',e.updated_at,'actor_id',actor_id,
    'approved',e.approved_poster_path is not null) into result
    from public.events e where e.id=event_id and e.data_scope='live' and e.review_status='pending';
  if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  return result;
end;
$$;

create function public.g1_bind_approved_poster(event_id uuid, actor_id uuid, original text, derivative text,
  expected_version timestamptz) returns uuid
language plpgsql security definer set search_path = pg_catalog
as $$
declare target uuid;
begin
  if not exists (select 1 from public.profiles where id=actor_id and role='admin') then
    raise sqlstate 'PT403' using message='FORBIDDEN';
  end if;
  if derivative is null or split_part(derivative,'/',1) <> event_id::text
    or not exists (select 1 from storage.objects o where o.bucket_id='event-poster-approved' and o.name=derivative)
    then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  update public.events e set approved_poster_path=derivative where e.id=event_id
    and e.updated_at=expected_version and e.review_status='pending' and e.poster_path=original
    and e.data_scope='live' returning e.id into target;
  if target is null then raise sqlstate 'PT409' using message='CONDITION_UNKNOWN'; end if;
  return target;
end;
$$;

create function public.g1_approved_poster(event_id uuid) returns text
language sql security definer stable set search_path = pg_catalog
as $$
  select e.approved_poster_path from public.events e where e.id=event_id
    and moit_private.is_current_live(e) and not e.alcohol_age_rule_applies
$$;

-- A poster is optional. If it exists, publication requires an approved derivative.
alter table public.events add constraint g1_public_poster_derivative
  check (published_at is null or poster_path is null or approved_poster_path is not null);

revoke execute on function public.g1_bind_original(uuid,text),public.g1_review_poster(uuid),
  public.g1_bind_approved_poster(uuid,uuid,text,text,timestamptz),public.g1_approved_poster(uuid)
  from public, anon, authenticated;
grant execute on function public.g1_bind_original(uuid,text),public.g1_review_poster(uuid) to authenticated;
grant execute on function public.g1_bind_approved_poster(uuid,uuid,text,text,timestamptz),public.g1_approved_poster(uuid)
  to service_role;
commit;
