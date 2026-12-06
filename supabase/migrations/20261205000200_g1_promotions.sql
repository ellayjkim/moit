begin;

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  organizer_id uuid not null references public.profiles(id),
  status text not null check (status in ('active','paused','exhausted','ended','canceled')),
  allocated_seconds bigint not null check (allocated_seconds > 0),
  used_seconds numeric not null default 0 check (used_seconds >= 0 and used_seconds <= allocated_seconds),
  active_since timestamptz,
  pause_reason text,
  platform_paused boolean not null default false,
  promoted_at timestamptz not null default clock_timestamp(),
  policy_version text not null,
  policy_acknowledged_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz,
  end_reason text,
  end_actor_id uuid references public.profiles(id),
  check ((status='active') = (active_since is not null))
);
create unique index g1_one_running_promotion on public.promotions(event_id) where status in ('active','paused');
create table public.promotion_intervals (
  id bigint generated always as identity primary key,
  promotion_id uuid not null references public.promotions(id),
  started_at timestamptz not null,
  ended_at timestamptz,
  end_reason text,
  check (ended_at is null or ended_at >= started_at)
);
create unique index g1_one_open_promotion_interval on public.promotion_intervals(promotion_id) where ended_at is null;
alter table public.promotions enable row level security;
alter table public.promotion_intervals enable row level security;
revoke all on public.promotions,public.promotion_intervals from anon,authenticated;

create function moit_private.sync_promotion(target uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare
 e public.events;
 p public.promotions;
 observed timestamptz;
 cutoff timestamptz;
 consumption numeric;
 next_status text;
 reason text;
 occupied bigint;
begin
 select * into e from public.events where id=target for update;
 if not found then return; end if;
 select * into p from public.promotions where event_id=target and status in ('active','paused') for update;
 if not found then return; end if;
 observed := clock_timestamp();
 cutoff := least(observed,e.end_at,e.application_deadline);
 if p.active_since is not null then
  cutoff := greatest(p.active_since, least(cutoff, p.active_since + (p.allocated_seconds-p.used_seconds) * interval '1 second'));
 end if;
 consumption := least(p.allocated_seconds,p.used_seconds+
   case when p.active_since is null then 0 else extract(epoch from cutoff-p.active_since) end);
 if e.status='canceled' then next_status:='canceled'; reason:='event_canceled';
 elsif e.status='ended' or e.end_at<=observed or e.application_deadline<=observed then
  next_status:='ended'; reason:=case when e.status='ended' or e.end_at<=observed then 'event_ended' else 'application_deadline' end;
 elsif consumption>=p.allocated_seconds then next_status:='exhausted'; reason:='time_exhausted';
 elsif p.platform_paused then next_status:='paused'; reason:='platform';
 elsif e.review_status<>'approved' then next_status:='paused'; reason:='review';
 elsif e.published_at is null then next_status:='paused'; reason:='unpublished';
 elsif e.applications_manually_closed_at is not null then next_status:='paused'; reason:='manually_closed';
 else
  if e.application_channel='internal' and e.capacity_limit is not null then
   select count(*) into occupied from public.applications a
    where a.event_id=target and a.status in ('submitted','accepted');
  end if;
  if occupied>=e.capacity_limit then next_status:='paused'; reason:='full';
  else next_status:='active'; end if;
 end if;
 if next_status='active' and p.status='active' then return; end if;
 if p.status='active' then
  update public.promotion_intervals set ended_at=cutoff,end_reason=reason
   where promotion_id=p.id and ended_at is null;
 elsif next_status='active' then
  insert into public.promotion_intervals(promotion_id,started_at) values(p.id,observed);
 end if;
 update public.promotions set status=next_status,used_seconds=consumption,
  active_since=case when next_status='active' then observed end,
  pause_reason=case when next_status='paused' then reason end,
  ended_at=case when next_status in ('ended','canceled','exhausted') then cutoff end,
  end_reason=case when next_status in ('ended','canceled','exhausted') then reason end,
  end_actor_id=case when next_status in ('ended','canceled','exhausted') then auth.uid() end,
  updated_at=observed where id=p.id;
end
$$;

create function moit_private.sync_promotion_after_write() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_table_name='events' then perform moit_private.sync_promotion(new.id);
 else perform moit_private.sync_promotion(coalesce(new.event_id,old.event_id)); end if;
 return null;
end
$$;
create trigger sync_event_promotion after update on public.events for each row execute function moit_private.sync_promotion_after_write();
create trigger sync_application_promotion after insert or update of status or delete on public.applications for each row execute function moit_private.sync_promotion_after_write();

create function public.g1_request_promotion(event_id uuid, product_days integer, acknowledged boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=moit_private.completed_actor();
 e public.events;
 promotion_id uuid;
begin
 if product_days is null or product_days not in (3,7,14) or acknowledged is not true then
  raise sqlstate 'PT400' using message='VALIDATION_ERROR';
 end if;
 select * into e from public.events where id=event_id for update;
 if e.id is null or e.organizer_id<>actor or not moit_private.is_current_live(e)
   or e.application_deadline<=clock_timestamp() then
  raise sqlstate 'PT404' using message='NOT_FOUND';
 end if;
 perform moit_private.sync_promotion(e.id);
 update public.promotions p set allocated_seconds=p.allocated_seconds+product_days*86400,
   policy_acknowledged_at=clock_timestamp(),updated_at=clock_timestamp()
   where p.event_id=e.id and p.status in ('active','paused') returning p.id into promotion_id;
 if promotion_id is null then
  insert into public.promotions(event_id,organizer_id,status,allocated_seconds,policy_version,policy_acknowledged_at)
   values(e.id,actor,'paused',product_days*86400,'v1.0',clock_timestamp()) returning id into promotion_id;
 end if;
 perform moit_private.sync_promotion(e.id);
 return promotion_id;
end
$$;

create function public.g1_platform_pause_promotion(event_id uuid, paused boolean)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=moit_private.completed_actor();
begin
 if paused is null or not exists (select 1 from public.profiles p where p.id=actor and p.role='admin') then
  raise sqlstate 'PT403' using message='FORBIDDEN';
 end if;
 perform 1 from public.events where id=event_id for update;
 update public.promotions p set platform_paused=paused where p.event_id=g1_platform_pause_promotion.event_id and status in ('active','paused');
 perform moit_private.sync_promotion(event_id);
end
$$;

create function public.g1_my_promotions()
returns setof public.promotions language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=moit_private.completed_actor();
 target uuid;
begin
 for target in select distinct p.event_id from public.promotions p where p.organizer_id=actor and status in ('active','paused') order by p.event_id
 loop perform moit_private.sync_promotion(target); end loop;
 return query select p.* from public.promotions p where p.organizer_id=actor order by p.promoted_at desc;
end
$$;

create or replace function moit_private.f1_candidate(e public.events) returns jsonb
language sql stable set search_path=pg_catalog as $$
  select moit_private.event_candidate(e) || jsonb_build_object(
    'review_status',e.review_status,'published_at',e.published_at,'ended_at',e.ended_at,
    'application_open_confirmed',e.application_open_confirmed,
    'applications_manually_closed_at',e.applications_manually_closed_at,
    'promotion',(select jsonb_build_object('active',true,'promoted_at',p.promoted_at,'active_until',b.until_at)
      from public.promotions p cross join lateral (
        select least(e.end_at,e.application_deadline,
          p.active_since+(p.allocated_seconds-p.used_seconds)*interval '1 second') as until_at
      ) b where p.event_id=e.id and p.status='active' and b.until_at>statement_timestamp())
  )
$$;

revoke all on function moit_private.sync_promotion(uuid),moit_private.sync_promotion_after_write(),
 public.g1_request_promotion(uuid,integer,boolean),public.g1_platform_pause_promotion(uuid,boolean),
 public.g1_my_promotions() from public,anon,authenticated;
grant execute on function public.g1_request_promotion(uuid,integer,boolean),
 public.g1_platform_pause_promotion(uuid,boolean),public.g1_my_promotions() to authenticated;

commit;
