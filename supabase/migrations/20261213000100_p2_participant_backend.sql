begin;

create table moit_private.p2_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles,
  category text not null check (category in ('planning','demand_survey')),
  title text not null check (char_length(btrim(title)) between 1 and 60 and title ~ '[^[:space:]]'),
  body text not null check (char_length(btrim(body)) between 1 and 2000 and body ~ '[^[:space:]]'),
  state text not null default 'visible' check (state in ('visible','deleted','hidden')),
  created_at timestamptz not null default clock_timestamp(),
  edited_at timestamptz
);
create index p2_posts_feed on moit_private.p2_posts(category,created_at desc,id desc) where state='visible';
create table moit_private.p2_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references moit_private.p2_posts,
  author_id uuid not null references public.profiles,
  body text not null check (char_length(btrim(body)) between 1 and 300 and body ~ '[^[:space:]]'),
  state text not null default 'visible' check (state in ('visible','deleted','hidden')),
  created_at timestamptz not null default clock_timestamp(),
  edited_at timestamptz
);
create index p2_comments_page on moit_private.p2_comments(post_id,created_at,id);
create table moit_private.p2_polls (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references moit_private.p2_posts,
  question text not null check (char_length(btrim(question)) between 1 and 60),
  closes_at timestamptz not null,
  closed_at timestamptz,
  first_response_at timestamptz
);
create table moit_private.p2_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references moit_private.p2_polls on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 30),
  sort_order integer not null check (sort_order between 1 and 6),
  unique(poll_id,sort_order),
  unique(poll_id,id)
);
create table moit_private.p2_votes (
  poll_id uuid not null references moit_private.p2_polls,
  user_id uuid not null references public.profiles,
  option_id uuid not null,
  responded_at timestamptz not null default clock_timestamp(),
  primary key(poll_id,user_id),
  foreign key(poll_id,option_id) references moit_private.p2_options(poll_id,id)
);
create index p2_votes_option on moit_private.p2_votes(poll_id,option_id);
create table moit_private.p2_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events,
  author_id uuid not null references public.profiles,
  body text not null check (char_length(btrim(body)) between 1 and 500 and body ~ '[^[:space:]]'),
  state text not null default 'visible' check (state in ('visible','deleted','hidden')),
  created_at timestamptz not null default clock_timestamp()
);
create index p2_messages_page on moit_private.p2_messages(event_id,created_at,id);
create table moit_private.p2_blocks (
  blocker_id uuid not null references public.profiles,
  blocked_id uuid not null references public.profiles,
  created_at timestamptz not null default clock_timestamp(),
  primary key(blocker_id,blocked_id),
  check(blocker_id<>blocked_id)
);
create index p2_blocks_reverse on moit_private.p2_blocks(blocked_id,blocker_id);
create table moit_private.p2_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles,
  target_type text not null check(target_type in ('community_post','community_comment','event_message')),
  target_id uuid not null,
  reason text not null check(reason in ('spam','abuse','privacy','sexual','scam','other')),
  detail text check(char_length(detail)<=500),
  evidence jsonb not null,
  status text not null default 'pending' check(status in ('pending','resolved','dismissed')),
  created_at timestamptz not null default clock_timestamp(),
  unique(reporter_id,target_type,target_id)
);
create index p2_reports_queue on moit_private.p2_reports(created_at,id) where status='pending';
create table moit_private.p2_attendances (
  user_id uuid not null references public.profiles,
  event_id uuid not null references public.events,
  created_at timestamptz not null default clock_timestamp(),
  primary key(user_id,event_id)
);
create table moit_private.p2_rate (
  user_id uuid not null references public.profiles,
  action text not null,
  admitted_at timestamptz not null,
  primary key(user_id,action)
);

alter table moit_private.p2_posts enable row level security;
alter table moit_private.p2_comments enable row level security;
alter table moit_private.p2_polls enable row level security;
alter table moit_private.p2_options enable row level security;
alter table moit_private.p2_votes enable row level security;
alter table moit_private.p2_messages enable row level security;
alter table moit_private.p2_blocks enable row level security;
alter table moit_private.p2_reports enable row level security;
alter table moit_private.p2_attendances enable row level security;
alter table moit_private.p2_rate enable row level security;

create function moit_private.p2_blocked(viewer uuid, other uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select from moit_private.p2_blocks b where (b.blocker_id=viewer and b.blocked_id=other)
 or (b.blocker_id=other and b.blocked_id=viewer))
$$;
create function moit_private.p2_reported(viewer uuid, kind text, target uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select from moit_private.p2_reports r where r.reporter_id=viewer and r.target_type=kind and r.target_id=target)
$$;
create function moit_private.p2_author(author_id uuid, viewer uuid) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('nickname',p.nickname,'verified_student',p.student_verified,'mine',coalesce(p.id=viewer,false))
 from public.profiles p where p.id=author_id
$$;
create function moit_private.p2_rate_limit(actor uuid, action_name text, cooldown interval) returns void
language plpgsql set search_path=pg_catalog as $$
begin
 insert into moit_private.p2_rate as r values(actor,action_name,clock_timestamp())
 on conflict (user_id,action) do update set admitted_at=excluded.admitted_at
 where r.admitted_at<=excluded.admitted_at-cooldown;
 if not found then raise sqlstate 'PT429' using message='RATE_LIMITED'; end if;
end
$$;
create function moit_private.p2_post_visible(p moit_private.p2_posts, viewer uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select p.state='visible' and not moit_private.p2_blocked(viewer,p.author_id)
 and not moit_private.p2_reported(viewer,'community_post',p.id)
$$;
create function moit_private.p2_poll_dto(p moit_private.p2_polls, viewer uuid) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',p.id,'question',p.question,'closes_at',p.closes_at,'closed_at',p.closed_at,
 'open',p.closed_at is null and p.closes_at>statement_timestamp(),'locked',p.first_response_at is not null,
 'total_votes',(select count(*) from moit_private.p2_votes v where v.poll_id=p.id),
 'my_option_id',(select v.option_id from moit_private.p2_votes v where v.poll_id=p.id and v.user_id=viewer),
 'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'label',o.label,'sort_order',o.sort_order,
 'votes',(select count(*) from moit_private.p2_votes v where v.poll_id=p.id and v.option_id=o.id)) order by o.sort_order)
 from moit_private.p2_options o where o.poll_id=p.id),'[]'))
$$;
create function moit_private.p2_post_summary(p moit_private.p2_posts, viewer uuid) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',p.id,'category',p.category,'title',p.title,'excerpt',left(p.body,240),
 'author',moit_private.p2_author(p.author_id,viewer),'created_at',p.created_at,'edited_at',p.edited_at,'data_scope','live',
 'comment_count',(select count(*) from moit_private.p2_comments c where c.post_id=p.id and c.state='visible' and not moit_private.p2_blocked(viewer,c.author_id)),
 'poll',(select jsonb_build_object('open',q.closed_at is null and q.closes_at>statement_timestamp(),
 'total_votes',(select count(*) from moit_private.p2_votes v where v.poll_id=q.id)) from moit_private.p2_polls q where q.post_id=p.id))
$$;
create function moit_private.p2_content(kind text, content_id uuid, parent uuid, author_id uuid, content text, state text, created timestamptz, viewer uuid) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',content_id,'author',moit_private.p2_author(author_id,viewer),'state',state,
 'body',case when state='visible' and not moit_private.p2_reported(viewer,kind,content_id) then content end,
 'created_at',created,'reported_by_me',moit_private.p2_reported(viewer,kind,content_id))
 || case when kind='event_message' then jsonb_build_object('event_id',parent) else '{}'::jsonb end
$$;
create function moit_private.p2_replace_poll(post uuid, input jsonb) returns void
language plpgsql set search_path=pg_catalog as $$
declare q moit_private.p2_polls; replacement uuid; deadline timestamptz;
begin
 select * into q from moit_private.p2_polls where post_id=post for update;
 if q.first_response_at is not null then raise sqlstate 'PT409' using message='POLL_LOCKED'; end if;
 if q.id is not null and (q.closed_at is not null or q.closes_at<=clock_timestamp()) then
  raise sqlstate 'PT409' using message='POLL_CLOSED';
 end if;
 if input='null'::jsonb then
  delete from moit_private.p2_polls where id=q.id;
  return;
 end if;
 if jsonb_typeof(input->'options') is distinct from 'array' or jsonb_typeof(input->'question') is distinct from 'string' then
  raise sqlstate 'PT400' using message='VALIDATION_ERROR';
 end if;
 deadline := (input->>'closes_at')::timestamptz;
 if deadline is null or deadline<=clock_timestamp() or jsonb_array_length(input->'options') not between 2 and 6
  or exists(select from jsonb_array_elements(input->'options') v where jsonb_typeof(v)<>'string')
  or (select count(distinct lower(btrim(v))) from jsonb_array_elements_text(input->'options') v)<>jsonb_array_length(input->'options') then
   raise sqlstate 'PT400' using message='VALIDATION_ERROR';
 end if;
 if q.id is null then
   insert into moit_private.p2_polls(post_id,question,closes_at) values(post,btrim(input->>'question'),deadline) returning id into replacement;
 else
   replacement:=q.id;
   update moit_private.p2_polls set question=btrim(input->>'question'),closes_at=deadline where id=replacement;
   delete from moit_private.p2_options where poll_id=replacement;
 end if;
 insert into moit_private.p2_options(poll_id,label,sort_order)
 select replacement,btrim(o.label),o.position from jsonb_array_elements_text(input->'options') with ordinality o(label,position);
end
$$;

create table public.p2_chat_signal (
 event_id uuid primary key references public.events,
 changed_at timestamptz not null default clock_timestamp()
);
alter table public.p2_chat_signal enable row level security;
revoke all on public.p2_chat_signal from public,anon,authenticated;
grant select on public.p2_chat_signal to service_role;
alter publication supabase_realtime add table public.p2_chat_signal;

create function moit_private.p2_signal(event_key uuid) returns void
language sql set search_path=pg_catalog as $$
 insert into public.p2_chat_signal(event_id) values(event_key)
 on conflict(event_id) do update set changed_at=clock_timestamp()
$$;

create function public.p2_api(operation text, input jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
 actor uuid := auth.uid();
 target uuid := (input->>'id')::uuid;
 p moit_private.p2_posts;
 c moit_private.p2_comments;
 q moit_private.p2_polls;
 m moit_private.p2_messages;
 reporting moit_private.p2_reports;
 person uuid;
 option_key uuid;
 kind text;
 evidence jsonb;
 access jsonb;
 result jsonb;
 edge jsonb;
 has_more boolean;
 page_limit integer := greatest(1,least(100,coalesce((input->>'limit')::int,30)));
 cursor_at timestamptz := (input #>> '{cursor,created_at}')::timestamptz;
 cursor_id uuid := (input #>> '{cursor,id}')::uuid;
begin
 if (cursor_at is null)<>(cursor_id is null) then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
 if operation not in ('posts','post','comments') then actor:=moit_private.completed_actor(); end if;

 case operation
 when 'posts' then
  if input->>'sort' not in ('new','poll') or input->>'category' not in ('planning','demand_survey')
   or input->>'sort' is null or input->>'category' is null then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  with items as (
   select x as post_row from moit_private.p2_posts x where x.category=input->>'category' and moit_private.p2_post_visible(x,actor)
    and (input->>'sort'='new' or exists(select from moit_private.p2_polls v where v.post_id=x.id and v.closed_at is null and v.closes_at>statement_timestamp()))
    and (cursor_at is null or (x.created_at,x.id)<(cursor_at,cursor_id))
   order by x.created_at desc,x.id desc limit page_limit+1
  ), numbered as (
   select post_row as row_data,row_number() over(order by (post_row).created_at desc,(post_row).id desc) as pos from items
  ) select coalesce(jsonb_agg(moit_private.p2_post_summary(row_data,actor) order by pos) filter(where pos<=page_limit),'[]'),
      (jsonb_agg(jsonb_build_object('created_at',(row_data).created_at,'id',(row_data).id)) filter(where pos=page_limit))->0,
      count(*)>page_limit into result,edge,has_more from numbered;
  return jsonb_build_object('items',result,'next_cursor',case when has_more then edge end);

 when 'post','comments','add_comment','update_post','delete_post' then
  if operation in ('post','comments') then
   select * into p from moit_private.p2_posts where id=target;
  else
   select * into p from moit_private.p2_posts where id=target for no key update;
  end if;
  if p.id is null or not moit_private.p2_post_visible(p,actor) then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  if operation='post' then
    return (moit_private.p2_post_summary(p,actor)-'excerpt'-'poll')||jsonb_build_object('body',p.body,
    'poll',(select moit_private.p2_poll_dto(v,actor) from moit_private.p2_polls v where v.post_id=p.id));
  elsif operation='comments' then
    with rows as (
      select x.*,row_number() over(order by x.created_at,x.id) as pos from moit_private.p2_comments x
      where x.post_id=p.id and not moit_private.p2_blocked(actor,x.author_id)
       and (cursor_at is null or (x.created_at,x.id)>(cursor_at,cursor_id))
      order by x.created_at,x.id limit page_limit+1
    ) select coalesce(jsonb_agg(moit_private.p2_content('community_comment',id,p.id,author_id,body,state,created_at,actor)
      ||jsonb_build_object('edited_at',edited_at) order by pos) filter(where pos<=page_limit),'[]'),
      (jsonb_agg(jsonb_build_object('created_at',created_at,'id',id)) filter(where pos=page_limit))->0,
      count(*)>page_limit into result,edge,has_more from rows;
    return jsonb_build_object('items',result,'next_cursor',case when has_more then edge end);
  elsif operation='add_comment' then
    perform moit_private.p2_rate_limit(actor,'comment',interval '2 seconds');
    insert into moit_private.p2_comments(post_id,author_id,body) values(p.id,actor,btrim(input->>'body')) returning * into c;
    return moit_private.p2_content('community_comment',c.id,p.id,actor,c.body,c.state,c.created_at,actor)||jsonb_build_object('edited_at',null);
  end if;
  if p.author_id<>actor then raise sqlstate 'PT403' using message='FORBIDDEN'; end if;
  if operation='delete_post' then update moit_private.p2_posts set state='deleted' where id=p.id;
  else
    update moit_private.p2_posts set title=case when input ? 'title' then btrim(input->>'title') else p.title end,
     body=case when input ? 'body' then btrim(input->>'body') else p.body end,edited_at=clock_timestamp() where id=p.id;
    if input ? 'poll' then perform moit_private.p2_replace_poll(p.id,input->'poll'); end if;
  end if;
  return jsonb_build_object('id',p.id);

 when 'create_post' then
  perform moit_private.p2_rate_limit(actor,'post',interval '2 seconds');
  insert into moit_private.p2_posts(author_id,category,title,body)
  values(actor,input->>'category',btrim(input->>'title'),btrim(input->>'body')) returning * into p;
  if input ? 'poll' then perform moit_private.p2_replace_poll(p.id,input->'poll'); end if;
  return jsonb_build_object('id',p.id);

 when 'update_comment','delete_comment' then
  select * into c from moit_private.p2_comments where id=target and state='visible' for update;
  select * into p from moit_private.p2_posts where id=c.post_id;
  if p.id is null or not moit_private.p2_post_visible(p,actor) or moit_private.p2_blocked(actor,c.author_id) then
    raise sqlstate 'PT404' using message='NOT_FOUND';
  end if;
  if c.author_id<>actor then raise sqlstate 'PT403' using message='FORBIDDEN'; end if;
  if operation='delete_comment' then
    update moit_private.p2_comments set state='deleted' where id=c.id;
    return jsonb_build_object('id',c.id);
  end if;
  update moit_private.p2_comments set body=btrim(input->>'body'),edited_at=clock_timestamp() where id=c.id returning * into c;
  return moit_private.p2_content('community_comment',c.id,p.id,actor,c.body,c.state,c.created_at,actor)||jsonb_build_object('edited_at',c.edited_at);

 when 'poll_vote','poll_close','poll_responses' then
  select * into q from moit_private.p2_polls where id=target;
  select * into p from moit_private.p2_posts where id=q.post_id for no key update;
  select * into q from moit_private.p2_polls where id=target for update;
  if q.id is null or p.id is null or not moit_private.p2_post_visible(p,actor) then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  if operation<>'poll_vote' and p.author_id<>actor then raise sqlstate 'PT403' using message='FORBIDDEN'; end if;
  if operation='poll_responses' then
   return coalesce((select jsonb_agg(jsonb_build_object('nickname',u.nickname,'option_id',v.option_id,'responded_at',v.responded_at)
      order by v.responded_at,v.user_id) from moit_private.p2_votes v join public.profiles u on u.id=v.user_id
      where v.poll_id=q.id and not moit_private.p2_blocked(actor,v.user_id)),'[]');
  elsif operation='poll_close' then
   update moit_private.p2_polls set closed_at=coalesce(closed_at,clock_timestamp()) where id=q.id returning * into q;
  else
   if q.closed_at is not null or q.closes_at<=clock_timestamp() then raise sqlstate 'PT409' using message='POLL_CLOSED'; end if;
   if not input ? 'option_id' then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
   option_key:=(input->>'option_id')::uuid;
   if option_key is null then delete from moit_private.p2_votes where poll_id=q.id and user_id=actor;
   else
     if not exists(select from moit_private.p2_options where poll_id=q.id and id=option_key) then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
     insert into moit_private.p2_votes(poll_id,user_id,option_id) values(q.id,actor,option_key)
      on conflict(poll_id,user_id) do update set option_id=excluded.option_id,responded_at=excluded.responded_at;
     update moit_private.p2_polls set first_response_at=coalesce(first_response_at,clock_timestamp()) where id=q.id returning * into q;
   end if;
  end if;
  return moit_private.p2_poll_dto(q,actor);

 when 'my_activity' then
  return jsonb_build_object(
    'posts',coalesce((select jsonb_agg(moit_private.p2_post_summary(x.post_row,actor) order by (x.post_row).created_at desc,(x.post_row).id desc)
        from (select p2_posts as post_row from moit_private.p2_posts where author_id=actor and state='visible' order by created_at desc,id desc limit 100) x),'[]'),
    'comments',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'post_id',x.post_id,'post_title',parent.title,'body',x.body,'created_at',x.created_at) order by x.created_at desc,x.id desc)
      from (select * from moit_private.p2_comments where author_id=actor and state='visible' order by created_at desc,id desc limit 100) x
      join moit_private.p2_posts parent on parent.id=x.post_id where moit_private.p2_post_visible(parent,actor)),'[]'));

 when 'messages','send_message','delete_message' then
  if operation='delete_message' then
   select * into m from moit_private.p2_messages where id=target and state='visible' for update;
   if m.id is null or moit_private.p2_blocked(actor,m.author_id) then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
   target:=m.event_id;
  end if;
  if operation<>'messages' then perform 1 from public.events where id=target for update; end if;
  access:=public.g1_chat_access(target);
  if operation='send_message' then
   if access->>'state'<>'open' then raise sqlstate 'PT409' using message='CHAT_READ_ONLY'; end if;
   perform moit_private.p2_rate_limit(actor,'message',interval '1 second');
   insert into moit_private.p2_messages(event_id,author_id,body) values(target,actor,btrim(input->>'body')) returning * into m;
   perform moit_private.p2_signal(target);
   return moit_private.p2_content('event_message',m.id,target,actor,m.body,m.state,m.created_at,actor);
  elsif operation='delete_message' then
   if m.author_id<>actor then raise sqlstate 'PT403' using message='FORBIDDEN'; end if;
   update moit_private.p2_messages set state='deleted' where id=m.id;
   perform moit_private.p2_signal(target);
   return jsonb_build_object('id',m.id);
  end if;
  with candidates as (
    select x.* from moit_private.p2_messages x where x.event_id=target
     and not moit_private.p2_blocked(actor,x.author_id)
     and (cursor_at is null or (x.created_at,x.id)>(cursor_at,cursor_id))
    order by case when cursor_at is null then x.created_at end desc,
      case when cursor_at is null then x.id end desc,x.created_at,x.id limit page_limit+1
  ), numbered as (
    select candidates.*,row_number() over(order by case when cursor_at is null then created_at end desc,
      case when cursor_at is null then id end desc,created_at,id) pos from candidates
  ) select coalesce(jsonb_agg(moit_private.p2_content('event_message',id,target,author_id,body,state,created_at,actor)
      order by created_at,id) filter(where pos<=page_limit),'[]'),
      (jsonb_agg(jsonb_build_object('created_at',created_at,'id',id) order by created_at desc,id desc) filter(where pos<=page_limit))->0,
      case when cursor_at is null then false else count(*)>page_limit end into result,edge,has_more from numbered;
  return jsonb_build_object('access',access,'messages',result,'resume_cursor',coalesce(edge,input->'cursor'),'has_more',has_more);

 when 'report','block_author' then
  kind:=input->>'target_type';
  if kind='community_post' then
    select * into p from moit_private.p2_posts where id=target;
    if p.id is not null and p.state='visible' then person:=p.author_id; evidence:=jsonb_build_object('title',p.title,'body',p.body); end if;
  elsif kind='community_comment' then
    select * into c from moit_private.p2_comments where id=target and state='visible';
    select * into p from moit_private.p2_posts where id=c.post_id;
    if p.id is not null and moit_private.p2_post_visible(p,actor) then person:=c.author_id; evidence:=jsonb_build_object('body',c.body,'post_id',p.id); end if;
  elsif kind='event_message' then
    select * into m from moit_private.p2_messages where id=target and state='visible';
    if m.id is not null then perform public.g1_chat_access(m.event_id); person:=m.author_id; evidence:=jsonb_build_object('body',m.body,'event_id',m.event_id); end if;
  else raise sqlstate 'PT400' using message='VALIDATION_ERROR';
  end if;
  if operation='report' then
   if input->>'reason' not in ('spam','abuse','privacy','sexual','scam','other') or input->>'reason' is null
    or coalesce(char_length(input->>'detail'),0)>500 then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text||':'||kind||':'||target::text,0));
   select * into reporting from moit_private.p2_reports where reporter_id=actor and target_type=kind and target_id=target;
   if reporting.id is not null then return jsonb_build_object('id',reporting.id,'status','pending','created_at',reporting.created_at); end if;
  end if;
  if person is null or (moit_private.p2_blocked(actor,person) and not (operation='block_author' and exists(select from moit_private.p2_blocks where blocker_id=actor and blocked_id=person))) then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
  if actor=person then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  if operation='block_author' then
   insert into moit_private.p2_blocks(blocker_id,blocked_id) values(actor,person) on conflict do nothing;
   return (select jsonb_build_object('blocked_user_id',b.blocked_id,'nickname',u.nickname,'created_at',b.created_at)
    from moit_private.p2_blocks b join public.profiles u on u.id=b.blocked_id where b.blocker_id=actor and b.blocked_id=person);
  end if;
  perform moit_private.p2_rate_limit(actor,'report',interval '5 seconds');
  insert into moit_private.p2_reports(reporter_id,target_type,target_id,reason,detail,evidence)
   values(actor,kind,target,input->>'reason',nullif(btrim(input->>'detail'),''),evidence)
   on conflict(reporter_id,target_type,target_id) do update set id=p2_reports.id returning * into reporting;
  return jsonb_build_object('id',reporting.id,'status','pending','created_at',reporting.created_at);

 when 'blocks' then
  return coalesce((select jsonb_agg(jsonb_build_object('blocked_user_id',b.blocked_id,'nickname',u.nickname,'created_at',b.created_at) order by b.created_at desc,b.blocked_id)
    from moit_private.p2_blocks b join public.profiles u on u.id=b.blocked_id where b.blocker_id=actor),'[]');
 when 'unblock' then
  delete from moit_private.p2_blocks where blocker_id=actor and blocked_id=target;
  return jsonb_build_object('blocked_user_id',target);
 when 'admin_reports' then
  if not exists(select from public.profiles where id=actor and role='admin') then raise sqlstate 'PT403' using message='FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at,r.id)
    from (select * from moit_private.p2_reports order by created_at,id limit page_limit) r),'[]');

 when 'attendances' then
  return coalesce((select jsonb_agg(jsonb_build_object('event_id',a.event_id,'created_at',a.created_at) order by a.created_at desc,a.event_id)
   from moit_private.p2_attendances a where a.user_id=actor),'[]');
 when 'set_attendance' then
  if jsonb_typeof(input->'attended') is distinct from 'boolean' then raise sqlstate 'PT400' using message='VALIDATION_ERROR'; end if;
  if (input->>'attended')::boolean then
   perform 1 from public.events e where e.id=target and e.status='ended' and e.ended_at is not null
    and moit_private.is_published_live(e) and not e.alcohol_age_rule_applies for update;
   if not found then raise sqlstate 'PT404' using message='NOT_FOUND'; end if;
   insert into moit_private.p2_attendances(user_id,event_id) values(actor,target) on conflict do nothing;
  else delete from moit_private.p2_attendances where user_id=actor and event_id=target;
  end if;
  return jsonb_build_object('event_id',target,'attended',(input->>'attended')::boolean);

 else raise sqlstate 'PT400' using message='VALIDATION_ERROR';
 end case;
end
$$;
revoke all on function public.p2_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.p2_api(text,jsonb) to anon,authenticated;

commit;
