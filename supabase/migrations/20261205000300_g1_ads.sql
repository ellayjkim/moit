begin;

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  image_path text not null check (image_path ~ '^[0-9a-f-]{36}[.]webp$'),
  target_url text not null check (target_url ~ '^https://[^[:space:]]+$' and length(target_url) <= 2048),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default false,
  data_scope public.data_scope not null default 'live',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at)
);
alter table public.ads enable row level security;
revoke all on public.ads from anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('brand-ads','brand-ads',false,10485760,array['image/webp']);

create function moit_private.require_ad_admin() returns void
language plpgsql stable security definer set search_path=pg_catalog as $$
declare actor uuid := moit_private.completed_actor();
begin
  if not exists (select 1 from public.profiles p where p.id=actor and p.role='admin') then
    raise sqlstate 'PT403' using message='FORBIDDEN';
  end if;
end
$$;

create function public.g1_admin_ads() returns setof public.ads
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  perform moit_private.require_ad_admin();
  return query select a.* from public.ads a where a.data_scope='live' order by a.created_at desc;
end
$$;

create function public.g1_save_ad(ad_id uuid, ad_title text, ad_target text,
  ad_start timestamptz, ad_end timestamptz, ad_active boolean, ad_image text default null)
returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare old_path text;
begin
  perform moit_private.require_ad_admin();
  if ad_image is not null and not exists (
    select 1 from storage.objects o where o.bucket_id='brand-ads' and o.name=ad_image
  ) then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  if ad_id is null then
    insert into public.ads(title,image_path,target_url,starts_at,ends_at,is_active)
      values (btrim(ad_title),ad_image,ad_target,ad_start,ad_end,ad_active);
    return null;
  end if;
  select a.image_path into old_path from public.ads a where a.id=ad_id and a.data_scope='live' for update;
  if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  update public.ads set title=btrim(ad_title),image_path=coalesce(ad_image,image_path),
    target_url=ad_target,starts_at=ad_start,ends_at=ad_end,is_active=ad_active,updated_at=now()
    where id=ad_id;
  return case when ad_image is not null and ad_image<>old_path then old_path end;
end
$$;

create function public.g1_active_ads() returns table(id uuid,title text,image_path text,target_url text,ends_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
  select a.id,a.title,a.image_path,a.target_url,a.ends_at from public.ads a
  where a.data_scope='live' and a.is_active and a.starts_at<=statement_timestamp() and a.ends_at>statement_timestamp()
  order by a.starts_at desc,a.id
$$;
revoke all on function moit_private.require_ad_admin(), public.g1_admin_ads(),
  public.g1_save_ad(uuid,text,text,timestamptz,timestamptz,boolean,text), public.g1_active_ads() from public,anon,authenticated;
grant execute on function public.g1_admin_ads(),public.g1_save_ad(uuid,text,text,timestamptz,timestamptz,boolean,text) to authenticated;
grant execute on function public.g1_active_ads() to service_role;

commit;
