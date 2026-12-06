-- Local review draft. Apply only to a disposable Supabase instance after review.
begin;

create schema moit_private;
revoke all on schema moit_private from public, anon, authenticated;

create type public.event_category as enum (
  'one_day_pub', 'university_pub', 'festival', 'performance', 'exhibition', 'flea_market', 'other'
);
create type public.data_scope as enum ('live', 'demo', 'internal');
create type public.student_status as enum ('student', 'non_student', 'unknown');
create type public.profile_role as enum ('user', 'admin');
create type public.event_review_status as enum ('draft', 'pending', 'approved', 'rejected', 'suspended');
create type public.event_status as enum ('active', 'changed', 'canceled', 'ended');
create type public.end_schedule_type as enum ('scheduled', 'undecided', 'ongoing');
create type public.event_eligibility as enum ('public', 'students_only', 'specific_university', 'unknown');
create type public.age_policy as enum ('unrestricted', 'restricted', 'unknown');
create type public.application_method as enum ('walk_in', 'advance', 'inquiry', 'unknown');
create type public.application_channel as enum ('internal', 'external', 'none', 'unknown');
create type public.application_status as enum ('submitted', 'accepted', 'rejected', 'canceled');
create type public.age_check_requirement as enum ('none', 'onsite_id_required');

create table public.universities (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*$' and code <> 'other'),
  name text not null check (btrim(name) <> ''),
  parent_code text references public.universities(code),
  is_active boolean not null default true,
  check (parent_code is distinct from code)
);

create table public.regions (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*$'),
  name text not null check (btrim(name) <> ''),
  group_code text not null check (group_code in ('sinchon_area', 'hongdae_area', 'other_area')),
  is_active boolean not null default true
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (btrim(nickname) <> ''),
  university text references public.universities(code),
  student_status public.student_status not null default 'unknown',
  student_verified boolean not null default false,
  verified_university text references public.universities(code),
  interests public.event_category[] not null default '{}',
  preferred_regions text[] not null default '{}',
  preferred_max_fee integer check (preferred_max_fee >= 0),
  role public.profile_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (student_verified or verified_university is null)
);

create table moit_private.profile_birth_dates (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  birth_date date not null,
  updated_at timestamptz not null default now()
);

create table moit_private.birth_date_changes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  changed_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id),
  title text not null check (btrim(title) <> ''),
  category public.event_category not null,
  description text,
  university text references public.universities(code),
  organizer_name text not null check (btrim(organizer_name) <> ''),
  poster_path text,
  start_at timestamptz,
  end_at timestamptz,
  end_schedule_type public.end_schedule_type not null,
  ended_at timestamptz,
  venue text,
  address text,
  latitude double precision,
  longitude double precision,
  region_code text references public.regions(code),
  fee integer check (fee >= 0),
  eligibility public.event_eligibility not null default 'unknown',
  eligible_university text references public.universities(code),
  eligibility_note text,
  age_policy public.age_policy not null default 'unknown',
  age_note text,
  alcohol_age_rule_applies boolean not null default false,
  organizer_min_age integer check (organizer_min_age >= 0),
  application_method public.application_method not null default 'unknown',
  application_channel public.application_channel not null default 'unknown',
  application_start_at timestamptz,
  application_deadline timestamptz,
  application_open_confirmed boolean not null default false,
  application_deadline_is_date_only boolean not null default false,
  applications_manually_closed_at timestamptz,
  capacity_limit integer check (capacity_limit > 0),
  application_url text check (application_url ~* '^https?://[^[:space:]]+$'),
  sns_url text check (sns_url ~* '^https?://[^[:space:]]+$'),
  source_url text check (source_url ~* '^https?://[^[:space:]]+$'),
  source_note text,
  review_note text,
  review_status public.event_review_status not null default 'draft',
  status public.event_status not null default 'active',
  data_scope public.data_scope not null,
  published_at timestamptz,
  promoted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check (latitude between -90 and 90 and longitude between -180 and 180),
  check (
    (end_schedule_type = 'scheduled' and start_at is not null and end_at is not null and end_at > start_at)
    or (end_schedule_type <> 'scheduled' and end_at is null)
  ),
  check ((status = 'ended') = (ended_at is not null)),
  check (not (eligibility = 'specific_university' and eligible_university is null)),
  check (application_start_at is null or application_deadline is null or application_start_at < application_deadline),
  check (not (application_method = 'advance' and application_channel = 'none')),
  check (application_channel <> 'external' or (application_method = 'advance' and application_url is not null)),
  check (application_channel <> 'internal' or application_method = 'advance'),
  check (not application_open_confirmed or (application_start_at is null and application_deadline is not null)),
  check (not application_deadline_is_date_only or application_deadline is not null),
  check (published_at is null or review_status = 'approved')
);

create table moit_private.event_review_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  actor_id uuid not null references public.profiles(id),
  previous_status public.event_review_status not null,
  next_status public.event_review_status not null,
  reason text,
  created_at timestamptz not null default now()
);

create table moit_private.event_publication_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  actor_id uuid not null references public.profiles(id),
  published boolean not null,
  created_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  applicant_id uuid not null references public.profiles(id),
  status public.application_status not null default 'submitted',
  age_check_requirement public.age_check_requirement not null default 'none',
  age_notice_acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, applicant_id),
  check (age_check_requirement <> 'onsite_id_required' or age_notice_acknowledged_at is not null)
);

create table public.event_payment_details (
  event_id uuid primary key references public.events(id),
  payment_instructions text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null references public.profiles(id),
  event_id uuid not null references public.events(id),
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create index events_owner_idx on public.events (organizer_id);
create index events_discovery_idx on public.events (data_scope, start_at, id)
  where review_status = 'approved' and published_at is not null and status in ('active', 'changed');
create index applications_occupancy_idx on public.applications (event_id)
  where status in ('submitted', 'accepted');
create index applications_applicant_idx on public.applications (applicant_id, created_at desc, id);

create function moit_private.set_updated_at() returns trigger
language plpgsql set search_path = pg_catalog
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
revoke execute on function moit_private.set_updated_at() from public, anon, authenticated;

create trigger profiles_updated before update on public.profiles
  for each row execute function moit_private.set_updated_at();
create trigger events_updated before update on public.events
  for each row execute function moit_private.set_updated_at();
create trigger applications_updated before update on public.applications
  for each row execute function moit_private.set_updated_at();
create trigger payment_details_updated before update on public.event_payment_details
  for each row execute function moit_private.set_updated_at();
create trigger profile_birth_dates_updated before update on moit_private.profile_birth_dates
  for each row execute function moit_private.set_updated_at();

alter table public.universities enable row level security;
alter table public.regions enable row level security;
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.applications enable row level security;
alter table public.event_payment_details enable row level security;
alter table public.favorites enable row level security;
alter table moit_private.profile_birth_dates enable row level security;
alter table moit_private.birth_date_changes enable row level security;
alter table moit_private.event_review_history enable row level security;
alter table moit_private.event_publication_history enable row level security;

-- Keep base data inaccessible until scoped server transactions and limited DTO reads are tested.
revoke all on table public.universities, public.regions, public.profiles, public.events,
  public.applications, public.event_payment_details, public.favorites
  from public, anon, authenticated;
revoke all on all tables in schema moit_private from public, anon, authenticated;

-- Private origin and approved derivatives use separate buckets. There are no client
-- object policies for these buckets in this draft. The server must authorize each operation.
insert into storage.buckets (id, name, public)
values ('event-poster-originals', 'event-poster-originals', false),
       ('event-poster-approved', 'event-poster-approved', false);

commit;
