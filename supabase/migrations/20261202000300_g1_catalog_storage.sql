begin;

-- Versioned product codes. Legal-dong/geocoding mappings are intentionally
-- not inferred from the display names below.
insert into public.universities (code,name) values
  ('yonsei','연세대학교'), ('sogang','서강대학교'), ('ewha','이화여자대학교'),
  ('hongik','홍익대학교'), ('chugye','추계예술대학교'), ('myongji','명지대학교'),
  ('kyonggi','경기대학교'), ('mtu','감리교신학대학교'), ('korea','고려대학교'),
  ('hanyang','한양대학교'), ('dongguk','동국대학교'), ('konkuk','건국대학교');
insert into public.universities (code,name,parent_code) values
  ('yonsei_mirae','연세대학교 미래캠퍼스','yonsei'),
  ('myongji_humanities','명지대학교 인문캠퍼스','myongji'),
  ('myongji_natural','명지대학교 자연캠퍼스','myongji'),
  ('kyonggi_seoul','경기대학교 서울캠퍼스','kyonggi'),
  ('kyonggi_suwon','경기대학교 수원캠퍼스','kyonggi'),
  ('korea_sejong','고려대학교 세종캠퍼스','korea'),
  ('hongik_sejong','홍익대학교 세종캠퍼스','hongik'),
  ('hanyang_erica','한양대학교 ERICA캠퍼스','hanyang'),
  ('dongguk_wise','동국대학교 WISE캠퍼스','dongguk'),
  ('konkuk_glocal','건국대학교 GLOCAL캠퍼스','konkuk');

insert into public.regions (code,name,group_code) values
  ('sinchon','신촌','sinchon_area'), ('idae','이대','sinchon_area'),
  ('hongdae','홍대','hongdae_area'), ('hapjeong','합정','hongdae_area'),
  ('sangsu','상수','hongdae_area'), ('yeonnam','연남','hongdae_area'),
  ('mangwon','망원','hongdae_area'), ('seoul_other','서울 기타','other_area'),
  ('outside_seoul','서울 외','other_area');

create function public.g1_catalog() returns jsonb
language sql security definer stable set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'universities', (select coalesce(jsonb_agg(to_jsonb(u)-'is_active' order by u.code),'[]'::jsonb)
      from public.universities u where u.is_active),
    'regions', (select coalesce(jsonb_agg(to_jsonb(r)-'is_active' order by r.code),'[]'::jsonb)
      from public.regions r where r.is_active))
$$;

-- Only draft owners may create immutable originals via Storage. Approved
-- derivatives have no direct client policy. Signed URLs require a future
-- server path that rechecks publication and the scope before signing.
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp']
  where id in ('event-poster-originals','event-poster-approved');

create function public.g1_can_upload_original(object_name text) returns boolean
language sql security definer stable set search_path = pg_catalog
as $$
  select exists (
    select 1 from public.events e
    where e.id::text=split_part(object_name,'/',1) and e.organizer_id=auth.uid()
      and e.data_scope='live' and e.review_status in ('draft','rejected')
      and exists (select 1 from moit_private.profile_birth_dates where profile_id=auth.uid())
      and object_name ~ '^[^/]+/[a-zA-Z0-9_-]+[.](jpg|jpeg|png|webp)$'
  )
$$;

create policy g1_original_insert_guard on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id not in ('event-poster-originals','event-poster-approved')
    or (bucket_id='event-poster-originals' and public.g1_can_upload_original(name)));
create policy g1_original_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id='event-poster-originals' and public.g1_can_upload_original(name));
create policy g1_poster_no_direct_read on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id not in ('event-poster-originals','event-poster-approved'));
create policy g1_poster_no_direct_update on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id not in ('event-poster-originals','event-poster-approved'))
  with check (bucket_id not in ('event-poster-originals','event-poster-approved'));
create policy g1_poster_no_direct_delete on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id not in ('event-poster-originals','event-poster-approved'));

revoke execute on function public.g1_catalog(),public.g1_can_upload_original(text) from public, anon, authenticated;
grant execute on function public.g1_catalog(),public.g1_can_upload_original(text) to anon, authenticated;

commit;
