begin;

create function public.g1_manage_application(application_id uuid, action text) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  a public.applications;
  e public.events;
  next_status public.application_status;
begin
  select * into a from public.applications where id=application_id;
  if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  select * into e from public.events where id=a.event_id and data_scope='live' for update;
  if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  select * into a from public.applications where id=application_id;
  if action = 'cancel' then
    if actor_id <> a.applicant_id then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
    if a.status not in ('submitted','accepted') then raise sqlstate 'PT409' using message='CONDITION_UNKNOWN'; end if;
    next_status := 'canceled';
  elsif action in ('accept','reject') then
    if actor_id <> e.organizer_id then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
    if a.status <> 'submitted' or e.status = 'canceled' then raise sqlstate 'PT409' using message='CONDITION_UNKNOWN'; end if;
    next_status := case when action='accept' then 'accepted'::public.application_status else 'rejected'::public.application_status end;
  else raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  update public.applications set status=next_status where id=a.id returning * into a;
  return to_jsonb(a)-'applicant_id'-'age_notice_acknowledged_at';
end;
$$;

create function public.g1_set_application_closure(event_id uuid, closed boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare actor_id uuid := moit_private.completed_actor();
  e public.events;
  at_time timestamptz;
begin
  if closed is null then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  select * into e from public.events where id=event_id and organizer_id=actor_id and data_scope='live' for update;
  if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  at_time := clock_timestamp();
  if not moit_private.is_published_live(e) or e.status not in ('active','changed') or e.end_at <= at_time
    or e.application_method <> 'advance' or e.application_channel <> 'internal'
    or e.application_deadline is null or e.application_deadline <= at_time then
    raise sqlstate 'PT409' using message='APPLICATION_CLOSED';
  end if;
  update public.events set applications_manually_closed_at =
    case when closed then coalesce(e.applications_manually_closed_at,at_time) end
    where id=e.id returning * into e;
  return jsonb_build_object('id',e.id,'applications_manually_closed_at',e.applications_manually_closed_at);
end;
$$;

revoke execute on function public.g1_manage_application(uuid,text),public.g1_set_application_closure(uuid,boolean)
  from public, anon, authenticated;
grant execute on function public.g1_manage_application(uuid,text),public.g1_set_application_closure(uuid,boolean)
  to authenticated;
commit;
