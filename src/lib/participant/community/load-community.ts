// 커뮤니티 데이터 로드 (서버 컴포넌트에서만 호출). 연동 후에는 Codex의 글·투표·댓글 조회로 바꾼다.
import { connection } from "next/server";
import { getDemoPersona } from "@/lib/participant/events/source";
import { buildPostDetail, buildPostList, type CommunityQuery } from "./build-community";
import { buildDemoPosts } from "./demo-posts";
import { getMyVotes } from "./votes";

export async function loadCommunityList(query: CommunityQuery) {
  await connection();
  const now = Date.now();
  const myVotes = await getMyVotes();
  return buildPostList(buildDemoPosts(now), query, myVotes, now);
}

export async function loadPost(id: string) {
  await connection();
  const now = Date.now();
  const post = buildDemoPosts(now).find((p) => p.id === id);
  if (!post) return null;
  const [myVotes, persona] = await Promise.all([getMyVotes(), getDemoPersona()]);
  return { view: buildPostDetail(post, myVotes[id] ?? null, now), loggedIn: persona.viewer !== null };
}
