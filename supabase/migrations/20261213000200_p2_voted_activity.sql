begin;

create index p2_votes_user_recency on moit_private.p2_votes(user_id, responded_at desc, poll_id);

create function public.p2_my_community_activity() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
 actor uuid := moit_private.completed_actor();
 activity jsonb;
 voted_posts jsonb;
begin
 activity := public.p2_api('my_activity');
 select coalesce(jsonb_agg(item order by responded_at desc, post_id desc), '[]')
 into voted_posts
 from (
  select v.responded_at, p.id as post_id, jsonb_build_object(
   'id', p.id, 'title', p.title, 'category', p.category, 'created_at', p.created_at,
   'poll', jsonb_build_object(
    'open', q.closed_at is null and q.closes_at > statement_timestamp(),
    'total_votes', (select count(*) from moit_private.p2_votes tally where tally.poll_id=q.id),
    'my_option_id', v.option_id
   )
  ) as item
  from moit_private.p2_votes v
  join moit_private.p2_polls q on q.id=v.poll_id
  join moit_private.p2_posts p on p.id=q.post_id
  where v.user_id=actor and moit_private.p2_post_visible(p,actor)
  order by v.responded_at desc,p.id desc
  limit 100
 ) ordered;
 return activity || jsonb_build_object('voted_posts', voted_posts);
end
$$;

revoke all on function public.p2_my_community_activity() from public,anon,authenticated;
grant execute on function public.p2_my_community_activity() to authenticated;

commit;
