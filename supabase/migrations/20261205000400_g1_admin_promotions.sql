begin;

create function public.g1_admin_promotions() returns table(
  event_id uuid, title text, status text, platform_paused boolean, pause_reason text
)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare actor uuid := moit_private.completed_actor();
begin
  if not exists (select 1 from public.profiles p where p.id=actor and p.role='admin') then
    raise sqlstate 'PT403' using message='FORBIDDEN';
  end if;
  return query select e.id,e.title,p.status,p.platform_paused,p.pause_reason
    from public.promotions p join public.events e on e.id=p.event_id
    where e.data_scope='live' and p.status in ('active','paused')
    order by p.promoted_at desc,p.id;
end
$$;
revoke all on function public.g1_admin_promotions() from public,anon,authenticated;
grant execute on function public.g1_admin_promotions() to authenticated;

commit;
