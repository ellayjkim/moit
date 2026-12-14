begin;

create function moit_private.organizer_event(e public.events) returns jsonb
language sql stable set search_path = pg_catalog
as $$
  select (to_jsonb(e)-'poster_path'-'approved_poster_path'-'organizer_id') ||
    jsonb_build_object('has_poster',e.poster_path is not null,'current_count',
      case when e.application_channel='internal' then
        (select count(*) from public.applications a where a.event_id=e.id and a.status in ('submitted','accepted'))
      end)
$$;

create function public.g1_organizer_events(event_id uuid default null) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
begin
  return coalesce((select jsonb_agg(moit_private.organizer_event(e) order by e.updated_at desc,e.id)
    from public.events e where e.data_scope='live' and e.organizer_id=actor_id
      and (event_id is null or e.id=event_id)), '[]'::jsonb);
end;
$$;

create function public.g1_admin_review_queue() returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
begin
  if not exists (select 1 from public.profiles where id=actor_id and role='admin') then
    raise sqlstate 'PT403' using message='FORBIDDEN';
  end if;
  return coalesce((select jsonb_agg(moit_private.organizer_event(e) order by e.updated_at,e.id)
    from public.events e where e.data_scope='live' and e.review_status='pending'), '[]'::jsonb);
end;
$$;

create table moit_private.poster_analysis_quota (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  last_requested_at timestamptz not null
);
alter table moit_private.poster_analysis_quota enable row level security;
revoke all on table moit_private.poster_analysis_quota from public, anon, authenticated;

create function public.g1_claim_poster_analysis() returns boolean
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  captured timestamptz := clock_timestamp();
begin
  insert into moit_private.poster_analysis_quota(profile_id,last_requested_at)
  values (actor_id,captured)
  on conflict (profile_id) do update set last_requested_at=excluded.last_requested_at
    where moit_private.poster_analysis_quota.last_requested_at <= captured - interval '20 seconds';
  return found;
end;
$$;

revoke execute on function moit_private.organizer_event(public.events) from public, anon, authenticated;
revoke execute on function public.g1_organizer_events(uuid),public.g1_admin_review_queue(),
  public.g1_claim_poster_analysis() from public, anon, authenticated;
grant execute on function public.g1_organizer_events(uuid),public.g1_admin_review_queue(),
  public.g1_claim_poster_analysis() to authenticated;

commit;
