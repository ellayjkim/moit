begin;

-- Scope comes from the endpoint, not from cookies or request bodies. These
-- endpoints serve live records only. Demo requires a separate reviewed boundary.
create schema if not exists moit_private;
revoke all on schema moit_private from public, anon, authenticated;

create function moit_private.actor() returns uuid
language plpgsql stable set search_path = pg_catalog
as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise sqlstate 'PT401' using message = 'UNAUTHENTICATED'; end if;
  return actor_id;
end;
$$;

create function moit_private.completed_actor() returns uuid
language plpgsql stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.actor();
begin
  if not exists (select 1 from moit_private.profile_birth_dates where profile_id = actor_id) then
    raise sqlstate 'PT403' using message = 'FORBIDDEN';
  end if;
  return actor_id;
end;
$$;

create function moit_private.valid_birth_date(value date) returns boolean
language sql stable set search_path = pg_catalog
as $$
  select value is not null and isfinite(value)
    and value >= date '0001-01-01'
    and value <= (statement_timestamp() at time zone 'Asia/Seoul')::date
$$;

create function public.g1_get_profile() returns jsonb
language sql security definer stable set search_path = pg_catalog
as $$
  select (to_jsonb(p) - 'role' - 'created_at' - 'updated_at') || jsonb_build_object(
    'verified_affiliation', case when u.code is not null then jsonb_build_object(
      'university_code',coalesce(u.parent_code,u.code),
      'campus_code',case when u.parent_code is not null then u.code end
    ) end)
  from public.profiles p left join public.universities u on p.verified_university=u.code
  where p.id = moit_private.actor()
$$;

create function public.g1_complete_profile(nickname text, birth_date date) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.actor();
begin
  if nickname is null or char_length(btrim(nickname)) not between 1 and 40
    or not moit_private.valid_birth_date(birth_date) then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  insert into public.profiles (id, nickname) values (actor_id, btrim(nickname))
    on conflict (id) do nothing;
  perform 1 from public.profiles where id = actor_id for update;
  insert into moit_private.profile_birth_dates (profile_id, birth_date)
    values (actor_id, birth_date) on conflict (profile_id) do nothing;
  return public.g1_get_profile();
end;
$$;

create function public.g1_update_profile(patch jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  candidate public.profiles;
begin
  if patch is null or jsonb_typeof(patch) <> 'object'
    or (patch - array['nickname','university','student_status','interests','preferred_regions','preferred_max_fee']) <> '{}'::jsonb then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  select * into candidate from public.profiles where id = actor_id for update;
  candidate := jsonb_populate_record(candidate, patch);
  if candidate.nickname is null or char_length(btrim(candidate.nickname)) not between 1 and 40
    or candidate.student_status is null
    or candidate.interests is null or array_position(candidate.interests, null) is not null
    or candidate.preferred_regions is null
    or candidate.preferred_max_fee < 0
    or (candidate.university is not null and not exists (
      select 1 from public.universities where code = candidate.university and is_active
    ))
    or exists (
      select 1 from unnest(candidate.preferred_regions) c
      where not exists (select 1 from public.regions where code = c and is_active)
    ) then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  update public.profiles set nickname = btrim(candidate.nickname),
    university = candidate.university, student_status = candidate.student_status,
    interests = candidate.interests, preferred_regions = candidate.preferred_regions,
    preferred_max_fee = candidate.preferred_max_fee where id = actor_id;
  return public.g1_get_profile();
end;
$$;

create function public.g1_get_birth_date() returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.actor();
begin
  return jsonb_build_object('birth_date', (
    select birth_date from moit_private.profile_birth_dates where profile_id = actor_id
  ));
end;
$$;

create function public.g1_correct_birth_date(new_date date) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  changed timestamptz;
begin
  if not moit_private.valid_birth_date(new_date) then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  perform 1 from public.profiles where id = actor_id for update;
  update moit_private.profile_birth_dates
    set birth_date = new_date where profile_id = actor_id and birth_date is distinct from new_date
    returning updated_at into changed;
  if found then
    insert into moit_private.birth_date_changes (profile_id, changed_at) values (actor_id, changed);
  else
    select updated_at into changed from moit_private.profile_birth_dates where profile_id = actor_id;
  end if;
  return jsonb_build_object('updated_at', changed);
end;
$$;

create function moit_private.is_published_live(e public.events) returns boolean
language sql stable set search_path = pg_catalog
as $$
  select e.data_scope = 'live' and e.review_status = 'approved' and e.published_at is not null
$$;

create function moit_private.is_current_live(e public.events) returns boolean
language sql stable set search_path = pg_catalog
as $$
  select moit_private.is_published_live(e) and e.status in ('active','changed')
    and (e.end_at is null or e.end_at > statement_timestamp())
$$;

create function public.g1_list_favorites() returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('event_id', f.event_id, 'created_at', f.created_at,
      'event', jsonb_build_object('id', e.id, 'title', e.title, 'start_at', e.start_at, 'status', e.status))
      order by f.created_at desc, f.event_id)
    from public.favorites f join public.events e on e.id = f.event_id
    where f.user_id = actor_id and moit_private.is_published_live(e)
  ), '[]'::jsonb);
end;
$$;

create function public.g1_set_favorite(event_id uuid, saved boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
begin
  if event_id is null or saved is null then raise sqlstate 'PT400' using message = 'VALIDATION_ERROR'; end if;
  if saved then
    if not exists (select 1 from public.events e where e.id = g1_set_favorite.event_id
      and moit_private.is_current_live(e) and not e.alcohol_age_rule_applies for share) then
      raise sqlstate 'PT404' using message = 'NOT_FOUND';
    end if;
    insert into public.favorites values (actor_id, event_id, now()) on conflict do nothing;
  else
    delete from public.favorites f where f.user_id = actor_id and f.event_id = g1_set_favorite.event_id;
  end if;
  return jsonb_build_object('event_id', event_id, 'saved', saved);
end;
$$;

create function public.g1_list_applications() returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.actor();
begin
  return coalesce((
    select jsonb_agg((to_jsonb(a) - 'applicant_id' - 'age_notice_acknowledged_at') ||
      jsonb_build_object('event', jsonb_build_object('id',e.id,'title',e.title,'start_at',e.start_at,
        'status',e.status,'visibility',case
          when moit_private.is_published_live(e) then 'published'
          when e.review_status = 'pending' then 'under_review'
          else 'unavailable' end)) order by a.created_at desc, a.id)
    from public.applications a join public.events e on e.id = a.event_id
    where a.applicant_id = actor_id and e.data_scope = 'live'
  ), '[]'::jsonb);
end;
$$;

create function public.g1_list_organizer_applicants(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
begin
  if not exists (select 1 from public.events e where e.id = event_id
    and e.organizer_id = actor_id and e.data_scope = 'live') then
    raise sqlstate 'PT404' using message = 'NOT_FOUND';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'nickname', p.nickname,
      'created_at', a.created_at, 'status', a.status, 'age_check_requirement', a.age_check_requirement)
      order by a.created_at desc, a.id)
    from public.applications a join public.profiles p on p.id = a.applicant_id
    where a.event_id = g1_list_organizer_applicants.event_id
  ), '[]'::jsonb);
end;
$$;

create function public.g1_get_payment_details(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  instructions text;
begin
  select d.payment_instructions into instructions
    from public.event_payment_details d join public.events e on e.id = d.event_id
    where d.event_id = g1_get_payment_details.event_id and e.data_scope = 'live'
      and (e.organizer_id = actor_id or
        (moit_private.is_published_live(e) and e.status <> 'canceled' and exists (
          select 1 from public.applications a where a.event_id = e.id
            and a.applicant_id = actor_id and a.status = 'accepted'
        )));
  if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  return jsonb_build_object('payment_instructions', instructions);
end;
$$;

create function public.g1_chat_access(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare e public.events;
  at_time timestamptz := statement_timestamp();
begin
  perform moit_private.completed_actor();
  select * into e from public.events where id = event_id;
  -- Canceled read access waits for the shared moderation/retention contract.
  -- Until F1 is connected, suppress alcohol-restricted rooms conservatively.
  if not found or not moit_private.is_published_live(e) or e.status = 'canceled'
    or e.alcohol_age_rule_applies or e.ended_at + interval '30 days' <= at_time then
    raise sqlstate 'PT404' using message = 'NOT_FOUND';
  end if;
  if e.ended_at is not null then
    return jsonb_build_object('state', case when e.ended_at + interval '24 hours' > at_time then 'open' else 'read_only' end,
      'write_until', e.ended_at + interval '24 hours',
      'reason', case when e.ended_at + interval '24 hours' <= at_time then 'ended' end);
  end if;
  if e.end_at <= at_time then
    return jsonb_build_object('state','read_only','write_until',null,'reason','scheduled_end_unconfirmed');
  end if;
  return jsonb_build_object('state','open','write_until',null,'reason',null);
end;
$$;

-- Deny raw access by default. Grant only the named RPCs below.
revoke execute on all functions in schema moit_private from public, anon, authenticated;
revoke execute on function public.g1_get_profile(), public.g1_complete_profile(text,date),
  public.g1_update_profile(jsonb), public.g1_get_birth_date(), public.g1_correct_birth_date(date),
  public.g1_list_favorites(), public.g1_set_favorite(uuid,boolean), public.g1_list_applications(),
  public.g1_list_organizer_applicants(uuid), public.g1_get_payment_details(uuid), public.g1_chat_access(uuid)
  from public, anon, authenticated;
grant execute on function public.g1_get_profile(), public.g1_complete_profile(text,date),
  public.g1_update_profile(jsonb), public.g1_get_birth_date(), public.g1_correct_birth_date(date),
  public.g1_list_favorites(), public.g1_set_favorite(uuid,boolean), public.g1_list_applications(),
  public.g1_list_organizer_applicants(uuid), public.g1_get_payment_details(uuid), public.g1_chat_access(uuid)
  to authenticated;

commit;
