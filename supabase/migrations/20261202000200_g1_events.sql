begin;

create function moit_private.event_candidate(e public.events) returns jsonb
language sql stable set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id',e.id,'title',e.title,'category',e.category,'description',e.description,
    'university',e.university,'organizer_name',e.organizer_name,'poster_url',null,
    'start_at',e.start_at,'end_at',e.end_at,'end_schedule_type',e.end_schedule_type,
    'venue',e.venue,'address',e.address,'latitude',e.latitude,'longitude',e.longitude,
    'region_code',e.region_code,'fee',e.fee,'eligibility',e.eligibility,
    'eligible_university',e.eligible_university,'eligibility_note',e.eligibility_note,
    'age_policy',e.age_policy,'age_note',e.age_note,'alcohol_age_rule_applies',e.alcohol_age_rule_applies,
    'organizer_min_age',e.organizer_min_age,'application_start_at',e.application_start_at,
    'application_deadline',e.application_deadline,'application_deadline_is_date_only',e.application_deadline_is_date_only,
    'application_method',e.application_method,'application_channel',e.application_channel,
    'application_url',e.application_url,'sns_url',e.sns_url,'source_url',e.source_url,
    'capacity_limit',e.capacity_limit,'status',e.status,'updated_at',e.updated_at,
    'data_scope',e.data_scope,'promotion',null
  ) || jsonb_build_object('current_count', n,
    'remaining_count', case when n is not null and e.capacity_limit is not null
      then greatest(0, e.capacity_limit - n) end)
  from (select case when e.application_channel = 'internal' then
    (select count(*) from public.applications a where a.event_id = e.id and a.status in ('submitted','accepted'))
    end as n) occupied
$$;

-- These are discovery candidates. Final personalized disclosure waits for F1.
-- In the interim do not disclose alcohol-restricted candidates at all.
create function public.g1_list_event_candidates(
  date_from date default null, date_to date default null, category public.event_category default null,
  regions text[] default null, q text default null, bounds double precision[] default null,
  after_id uuid default null, page_size integer default 30
) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare lower_time timestamptz;
  upper_time timestamptz;
  output jsonb;
begin
  if (date_from is not null and not isfinite(date_from))
    or (date_to is not null and not isfinite(date_to))
    or date_from > date_to or page_size is null or page_size not between 1 and 100
    or char_length(q) > 100
    or (bounds is not null and not coalesce(
      array_ndims(bounds) = 1 and array_lower(bounds,1) = 1 and cardinality(bounds) = 4
      and bounds[1] between -180 and 180 and bounds[3] between -180 and 180
      and bounds[2] between -90 and 90 and bounds[4] between -90 and 90
      and bounds[1] <= bounds[3] and bounds[2] <= bounds[4], false)) then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  lower_time := date_from::timestamp at time zone 'Asia/Seoul';
  upper_time := (date_to + 1)::timestamp at time zone 'Asia/Seoul';
  with picked as (
    select e, e.id from public.events e
    where moit_private.is_current_live(e) and not e.alcohol_age_rule_applies
      and (after_id is null or e.id > after_id)
      and (g1_list_event_candidates.category is null or e.category = g1_list_event_candidates.category)
      and (coalesce(cardinality(regions),0) = 0 or e.region_code = any(regions))
      and (q is null or strpos(lower(concat_ws(' ', e.title, e.organizer_name, e.venue)), lower(btrim(q))) > 0)
      and (bounds is null or (e.longitude between bounds[1] and bounds[3]
        and e.latitude between bounds[2] and bounds[4]))
      and (upper_time is null or e.start_at is null or e.start_at < upper_time)
      and (lower_time is null or e.end_at is null or e.end_at > lower_time)
    order by e.id limit page_size + 1
  ), page as (
    select * from picked order by id limit page_size
  )
  select jsonb_build_object('items', coalesce(jsonb_agg(moit_private.event_candidate(e) order by id),'[]'::jsonb),
    'next_cursor', case when (select count(*) from picked) > page_size
      then (array_agg(id order by id desc))[1] end)
  into output from page;
  return output;
end;
$$;

create function public.g1_get_event_candidate(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare item jsonb;
begin
  select moit_private.event_candidate(e) into item from public.events e where e.id = event_id
    and moit_private.is_current_live(e) and not e.alcohol_age_rule_applies;
  if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  return item;
end;
$$;

create function public.g1_save_event_draft(event_id uuid, patch jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  e public.events;
  was_published boolean := false;
  prior_status public.event_review_status := 'draft';
  requires_review boolean := false;
begin
  if patch is null or jsonb_typeof(patch) <> 'object' or
    (patch - array['title','category','description','university','organizer_name','start_at','end_at',
      'end_schedule_type','venue','address','latitude','longitude','region_code','fee','eligibility',
      'eligible_university','eligibility_note','age_policy','age_note','alcohol_age_rule_applies',
      'organizer_min_age','application_method','application_channel','application_start_at',
      'application_deadline','application_open_confirmed','application_deadline_is_date_only',
      'capacity_limit','application_url','sns_url','source_url','source_note']) <> '{}'::jsonb then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  if event_id is null then
    e := jsonb_populate_record(null::public.events, patch);
    insert into public.events (organizer_id,title,category,organizer_name,end_schedule_type,start_at,end_at,data_scope)
      values (actor_id,e.title,e.category,e.organizer_name,e.end_schedule_type,e.start_at,e.end_at,'live')
      returning * into e;
  else
    select * into e from public.events where id = event_id and organizer_id = actor_id and data_scope = 'live' for update;
    if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
    if e.review_status not in ('draft','rejected','approved') or e.status not in ('active','changed') then
      raise sqlstate 'PT409' using message = 'CONDITION_UNKNOWN';
    end if;
    -- Description and SNS edits are the agreed non-core changes.
    select exists (select 1 from jsonb_each(patch - array['description','sns_url']) fields
      where (to_jsonb(e)->fields.key) is distinct from fields.value)
      and e.review_status='approved' into requires_review;
    prior_status := e.review_status;
    was_published := e.published_at is not null;
  end if;
  if patch = '{}'::jsonb then return e.id; end if;
  e := jsonb_populate_record(e, patch);
  if e.capacity_limit is not null and (select count(*) from public.applications a
    where a.event_id=e.id and a.status in ('submitted','accepted')) > e.capacity_limit then
    raise sqlstate 'PT409' using message = 'CAPACITY_FULL';
  end if;
  if (e.university is not null and not exists (select 1 from public.universities where code=e.university and is_active))
    or (e.eligible_university is not null and not exists (select 1 from public.universities where code=e.eligible_university and is_active))
    or (e.region_code is not null and not exists (select 1 from public.regions where code=e.region_code and is_active)) then
    raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
  end if;
  update public.events set title=e.title, category=e.category, description=e.description, university=e.university,
    organizer_name=e.organizer_name,start_at=e.start_at,end_at=e.end_at,end_schedule_type=e.end_schedule_type,
    venue=e.venue,address=e.address,latitude=e.latitude,longitude=e.longitude,region_code=e.region_code,fee=e.fee,
    eligibility=e.eligibility,eligible_university=e.eligible_university,eligibility_note=e.eligibility_note,
    age_policy=e.age_policy,age_note=e.age_note,alcohol_age_rule_applies=e.alcohol_age_rule_applies,
    organizer_min_age=e.organizer_min_age,application_method=e.application_method,application_channel=e.application_channel,
    application_start_at=e.application_start_at,application_deadline=e.application_deadline,
    application_open_confirmed=e.application_open_confirmed,application_deadline_is_date_only=e.application_deadline_is_date_only,
    capacity_limit=e.capacity_limit,application_url=e.application_url,sns_url=e.sns_url,source_url=e.source_url,source_note=e.source_note,
    review_status=case when requires_review then 'pending'::public.event_review_status else prior_status end,
    published_at=case when requires_review then null else e.published_at end
  where id = e.id;
  if requires_review then
    insert into moit_private.event_review_history(event_id,actor_id,previous_status,next_status)
      values (e.id,actor_id,'approved','pending');
  end if;
  if was_published and requires_review then
    insert into moit_private.event_publication_history(event_id,actor_id,published)
      values (e.id,actor_id,false);
  end if;
  return e.id;
end;
$$;

create function public.g1_transition_event(event_id uuid, action text, reason text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  e public.events;
  next_status public.event_review_status;
  next_published timestamptz;
  next_event_status public.event_status;
  next_ended_at timestamptz;
  is_admin boolean;
begin
  select * into e from public.events where id = event_id and data_scope = 'live' for update;
  if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  select role = 'admin' into is_admin from public.profiles where id = actor_id;
  next_status := e.review_status;
  next_published := e.published_at;
  next_event_status := e.status;
  next_ended_at := e.ended_at;
  if action in ('approve','reject','suspend') then
    if not is_admin then raise sqlstate 'PT403' using message = 'FORBIDDEN'; end if;
    if action = 'suspend' then
      next_status := 'suspended';
    elsif e.review_status = 'pending' then
      next_status := case when action = 'approve' then 'approved'::public.event_review_status else 'rejected'::public.event_review_status end;
    else raise sqlstate 'PT409' using message = 'CONDITION_UNKNOWN'; end if;
    next_published := null;
  else
    if e.organizer_id <> actor_id then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
    case action
      when 'submit_review' then
        if e.review_status not in ('draft','rejected') or e.start_at is null or nullif(btrim(e.venue),'') is null
          or coalesce(nullif(btrim(e.source_url),''),nullif(btrim(e.source_note),'')) is null then
          raise sqlstate 'PT409' using message = 'CONDITION_UNKNOWN';
        end if;
        next_status := 'pending';
        next_published := null;
      when 'publish' then
        if e.review_status <> 'approved' or e.status not in ('active','changed')
          or e.end_at <= statement_timestamp() then raise sqlstate 'PT409' using message = 'CONDITION_UNKNOWN'; end if;
        next_published := coalesce(e.published_at,statement_timestamp());
      when 'unpublish' then next_published := null;
      when 'cancel' then
        if e.status not in ('active','changed') then raise sqlstate 'PT409' using message='CONDITION_UNKNOWN'; end if;
        next_event_status := 'canceled';
        next_published := null;
      when 'end' then
        if e.status not in ('active','changed') or e.start_at is null or e.start_at > clock_timestamp()
          then raise sqlstate 'PT409' using message='CONDITION_UNKNOWN'; end if;
        next_event_status := 'ended';
        next_ended_at := clock_timestamp();
      else raise sqlstate 'PT400' using message = 'VALIDATION_ERROR';
    end case;
  end if;
  if next_status is distinct from e.review_status then
    insert into moit_private.event_review_history(event_id,actor_id,previous_status,next_status,reason)
      values (e.id,actor_id,e.review_status,next_status,case when is_admin then reason end);
  end if;
  if next_published is distinct from e.published_at then
    insert into moit_private.event_publication_history(event_id,actor_id,published)
      values (e.id,actor_id,next_published is not null);
  end if;
  update public.events set review_status=next_status,published_at=next_published,
    status=next_event_status,ended_at=next_ended_at,
    review_note=case when action in ('approve','reject','suspend') then reason else review_note end where id=e.id;
  return jsonb_build_object('id',e.id,'review_status',next_status,'published_at',next_published, 'status',next_event_status, 'ended_at',next_ended_at);
end;
$$;

-- The submit primitive accepts only a trusted server call AFTER the shared F1
-- evaluation. It is intentionally not wired to an HTTP or Authenticated RPC.
create function public.g1_insert_application(
  event_id uuid, applicant_id uuid, expected_event_version timestamptz,
  expected_profile_version timestamptz, expected_birth_version timestamptz,
  checked_age public.age_check_requirement, acknowledged boolean
) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare e public.events;
  p public.profiles;
  birth_version timestamptz;
  a public.applications;
  checked_at timestamptz;
begin
  select * into e from public.events where id=event_id for update;
  checked_at := clock_timestamp();
  if e.id is null then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  if not moit_private.is_published_live(e) or e.status not in ('active','changed')
    or e.end_at <= checked_at then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  select * into p from public.profiles where id=applicant_id for update;
  select updated_at into birth_version from moit_private.profile_birth_dates where profile_id=applicant_id;
  checked_at := clock_timestamp();
  if e.end_at <= checked_at then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  if p.id is null or birth_version is null or e.organizer_id=applicant_id then
    raise sqlstate 'PT403' using message = 'FORBIDDEN';
  end if;
  if e.updated_at is distinct from expected_event_version or p.updated_at is distinct from expected_profile_version
    or birth_version is distinct from expected_birth_version
    or e.application_method <> 'advance' or e.application_channel <> 'internal'
    or (e.end_schedule_type = 'undecided' and e.start_at <= checked_at)
    or e.application_deadline is null or (e.application_start_at is null and not e.application_open_confirmed) then
    raise sqlstate 'PT409' using message = 'CONDITION_UNKNOWN';
  end if;
  if e.application_deadline <= checked_at then raise sqlstate 'PT409' using message = 'DEADLINE_PASSED'; end if;
  if e.applications_manually_closed_at is not null then raise sqlstate 'PT409' using message = 'MANUALLY_CLOSED'; end if;
  if e.application_start_at > checked_at then raise sqlstate 'PT409' using message = 'NOT_OPEN_YET'; end if;
  select * into a from public.applications x
    where x.event_id=g1_insert_application.event_id and x.applicant_id=g1_insert_application.applicant_id;
  if found and a.status <> 'canceled' then raise sqlstate 'PT409' using message = 'DUPLICATE_APPLICATION'; end if;
  if e.capacity_limit is not null and (select count(*) from public.applications x
    where x.event_id=e.id and x.status in ('submitted','accepted')) >= e.capacity_limit then
    raise sqlstate 'PT409' using message = 'CAPACITY_FULL';
  end if;
  if checked_age is null or e.age_policy = 'unknown' or
    (e.age_policy = 'restricted' and (checked_age <> 'onsite_id_required' or acknowledged is not true)) then
    raise sqlstate 'PT409' using message = 'AGE_NOTICE_REQUIRED';
  end if;
  if a.id is null then
    insert into public.applications (event_id,applicant_id,age_check_requirement,age_notice_acknowledged_at)
      values (event_id,applicant_id,checked_age,case when checked_age='onsite_id_required' then checked_at end)
      returning * into a;
  else
    update public.applications set status='submitted',age_check_requirement=checked_age,
      age_notice_acknowledged_at=case when checked_age='onsite_id_required' then checked_at end
      where id=a.id returning * into a;
  end if;
  return to_jsonb(a) - 'applicant_id' - 'age_notice_acknowledged_at';
end;
$$;

revoke execute on function moit_private.event_candidate(public.events) from public, anon, authenticated;
revoke execute on function public.g1_list_event_candidates(date,date,public.event_category,text[],text,double precision[],uuid,integer),
  public.g1_get_event_candidate(uuid),public.g1_save_event_draft(uuid,jsonb),
  public.g1_transition_event(uuid,text,text),
  public.g1_insert_application(uuid,uuid,timestamptz,timestamptz,timestamptz,public.age_check_requirement,boolean)
  from public, anon, authenticated;
grant execute on function public.g1_list_event_candidates(date,date,public.event_category,text[],text,double precision[],uuid,integer),
  public.g1_get_event_candidate(uuid) to anon, authenticated;
grant execute on function public.g1_save_event_draft(uuid,jsonb),public.g1_transition_event(uuid,text,text)
  to authenticated;
grant execute on function public.g1_insert_application(uuid,uuid,timestamptz,timestamptz,timestamptz,public.age_check_requirement,boolean)
  to service_role;

commit;
