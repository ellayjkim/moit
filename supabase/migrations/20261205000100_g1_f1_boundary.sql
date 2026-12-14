begin;

create function moit_private.f1_candidate(e public.events) returns jsonb
language sql stable set search_path = pg_catalog
as $$
  select moit_private.event_candidate(e) || jsonb_build_object(
    'review_status',e.review_status,'published_at',e.published_at,'ended_at',e.ended_at,
    'application_open_confirmed',e.application_open_confirmed,
    'applications_manually_closed_at',e.applications_manually_closed_at
  )
$$;

create function public.g1_f1_list(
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
    where moit_private.is_current_live(e)
      and (after_id is null or e.id > after_id)
      and (g1_f1_list.category is null or e.category = g1_f1_list.category)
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
  select jsonb_build_object('items', coalesce(jsonb_agg(moit_private.f1_candidate(e) order by id),'[]'::jsonb),
    'next_cursor', case when (select count(*) from picked) > page_size
      then (array_agg(id order by id desc))[1] end)
  into output from page;
  return output;
end;
$$;

create function public.g1_f1_detail(event_id uuid) returns jsonb
language plpgsql security definer stable set search_path = pg_catalog
as $$
declare item jsonb;
begin
  select moit_private.f1_candidate(e) into item from public.events e where e.id = event_id
    and moit_private.is_current_live(e);
  if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND'; end if;
  return item;
end;
$$;

create function public.g1_f1_viewer(viewer_id uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'profile',jsonb_build_object(
      'student_status',p.student_status,'student_verified',p.student_verified,
      'verified_affiliation',case when u.code is not null then jsonb_build_object(
        'university_code',coalesce(u.parent_code,u.code),
        'campus_code',case when u.parent_code is not null then u.code end
      ) end
    ),
    'profile_version',p.updated_at,'birth_date',b.birth_date,'birth_version',b.updated_at
  )
  from public.profiles p
  left join public.universities u on u.code=p.verified_university
  left join moit_private.profile_birth_dates b on b.profile_id=p.id
  where p.id=viewer_id
$$;

-- Only the server may obtain potentially concealed candidate rows and protected inputs.
revoke all on function public.g1_f1_list(date,date,public.event_category,text[],text,double precision[],uuid,integer),
  public.g1_f1_detail(uuid),public.g1_f1_viewer(uuid) from public,anon,authenticated;
grant execute on function public.g1_f1_list(date,date,public.event_category,text[],text,double precision[],uuid,integer),
  public.g1_f1_detail(uuid),public.g1_f1_viewer(uuid) to service_role;
revoke all on function moit_private.f1_candidate(public.events) from public,anon,authenticated;

commit;
