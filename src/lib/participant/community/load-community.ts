// 커뮤니티 데이터 로드 (서버 컴포넌트에서만 호출). 연동 후에는 Codex의 글·투표·댓글 조회로 바꾼다.
import { connection } from "next/server";
import { getDemoPersona } from "@/lib/participant/events/source";
import { getMySafetyFilter } from "@/lib/participant/safety/safety";
import { applyCommentSafety, buildPostDetail, buildPostList, visiblePosts, type CommunityQuery } from "./build-community";
import { buildDemoPosts } from "./demo-posts";
import { getMyVotes } from "./votes";

export async function loadCommunityList(query: CommunityQuery) {
  await connection();
  const now = Date.now();
  const [myVotes, safety] = await Promise.all([getMyVotes(), getMySafetyFilter()]);
  return buildPostList(visiblePosts(buildDemoPosts(now), safety), query, myVotes, now);
}

export async function loadPost(id: string) {
  await connection();
  const now = Date.now();
  const post = buildDemoPosts(now).find((p) => p.id === id);
  if (!post) return null;
  const [myVotes, persona, safety] = await Promise.all([getMyVotes(), getDemoPersona(), getMySafetyFilter()]);
  const { post: shown, reportedCommentIds, blockedCommentCount } = applyCommentSafety(post, safety);
  return {
    view: buildPostDetail(shown, myVotes[id] ?? null, now, reportedCommentIds),
    loggedIn: persona.viewer !== null,
    myNickname: persona.nickname,
    /** 차단한 사용자의 글 · 내가 신고한 글 (본문 대신 안내) */
    hiddenReason: safety.blocked.has(post.author) ? ("blocked" as const) : safety.reported.has(`post:${post.id}`) ? ("reported" as const) : null,
    blockedCommentCount,
  };
}
