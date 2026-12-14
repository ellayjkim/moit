// 커뮤니티 데이터 로드 (서버 컴포넌트에서만 호출). 시연은 시연 글 + 쿠키, 운영은 Codex P2 조회(live-p2.ts).
import { connection } from "next/server";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { loadLiveCommunityList, loadLiveEditablePost, loadLiveMyActivity, loadLivePost } from "@/lib/participant/api/live-p2";
import { DEMO_PERSONAS } from "@/lib/participant/demo/personas";
import { getDemoPersona } from "@/lib/participant/events/source";
import { getMySafetyFilter } from "@/lib/participant/safety/safety";
import {
  applyCommentSafety,
  buildPoll,
  buildPostDetail,
  buildPostList,
  formatRelative,
  POST_TYPES,
  visiblePosts,
  type CommunityQuery,
} from "./build-community";
import { getCommunityPosts, getCommunityStore } from "./source";
import { applyBrowserVotes, authorPollResults, hasVotesOn, isoToKstLocal } from "./store";
import { getAllVotes } from "./votes";

const nicknameOf = (id: string) => DEMO_PERSONAS.find((p) => p.id === id)?.nickname ?? null;

async function loadPosts(now: number) {
  const [posts, allVotes, persona] = await Promise.all([getCommunityPosts(now), getAllVotes(), getDemoPersona()]);
  const myVotes = persona.viewer ? (allVotes[persona.id] ?? {}) : {};
  return { posts: applyBrowserVotes(posts, allVotes, persona.id), allVotes, myVotes, persona };
}

export async function loadCommunityList(query: CommunityQuery) {
  await connection();
  if (isLiveData()) return loadLiveCommunityList(query);
  const now = Date.now();
  const [{ posts, myVotes }, safety] = await Promise.all([loadPosts(now), getMySafetyFilter()]);
  return buildPostList(visiblePosts(posts, safety), query, myVotes, now);
}

export async function loadPost(id: string) {
  await connection();
  if (isLiveData()) {
    const [live, persona] = await Promise.all([loadLivePost(id), getDemoPersona()]);
    if (!live) return null;
    return {
      view: live.view,
      loggedIn: persona.viewer !== null,
      myNickname: persona.nickname,
      authorResults: live.authorResults,
      // 차단한 작성자의 글·내가 신고한 글은 서버가 이미 보여 주지 않는다
      hiddenReason: null,
      blockedCommentCount: 0,
    };
  }
  const now = Date.now();
  const [{ posts, allVotes, myVotes, persona }, safety] = await Promise.all([loadPosts(now), getMySafetyFilter()]);
  const post = posts.find((p) => p.id === id);
  if (!post) return null;
  const me = persona.viewer ? persona.id : null;
  const { post: shown, reportedCommentIds, blockedCommentCount } = applyCommentSafety(post, safety);
  const view = buildPostDetail(shown, myVotes[id] ?? null, now, reportedCommentIds, me);
  return {
    view,
    loggedIn: persona.viewer !== null,
    myNickname: persona.nickname,
    /** 작성자 결과: 내가 쓴 글의 투표에서 누가 무엇을 골랐는지 */
    authorResults: view.mine ? authorPollResults(post, allVotes, nicknameOf) : null,
    /** 차단한 사용자의 글 · 내가 신고한 글 (본문 대신 안내) */
    hiddenReason: safety.blocked.has(post.author) ? ("blocked" as const) : safety.reported.has(`post:${post.id}`) ? ("reported" as const) : null,
    blockedCommentCount,
  };
}

export interface EditablePost {
  postId: string;
  type: "plan" | "survey";
  title: string;
  body: string;
  poll: { question: string; options: string[]; closesAt: string } | null;
  /** 표가 있거나 마감한 투표: 질문·선택지·마감 일시를 고칠 수 없다 */
  pollLocked: boolean;
}

/** 글 고치기 화면. 이 브라우저에서 내가 쓴 글이 아니면 null */
export async function loadEditablePost(id: string): Promise<EditablePost | null> {
  await connection();
  if (isLiveData()) return loadLiveEditablePost(id);
  const [persona, store, allVotes] = await Promise.all([getDemoPersona(), getCommunityStore(), getAllVotes()]);
  const post = store.posts.find((p) => p.id === id && p.persona === persona.id);
  if (!persona.viewer || !post) return null;
  return {
    postId: post.id,
    type: post.type,
    title: post.title,
    body: post.body,
    poll: post.poll && { question: post.poll.question, options: post.poll.options, closesAt: isoToKstLocal(post.poll.closes_at) },
    pollLocked: post.poll !== null && (hasVotesOn(allVotes, post.id) || post.poll_closed_at !== undefined),
  };
}

export interface MyActivity {
  posts: { id: string; href: string; typeLabel: string; title: string; timeText: string; commentCount: number; poll: { open: boolean; total: number } | null }[];
  comments: { id: string; href: string; postTitle: string; body: string; timeText: string }[];
  votes: { postId: string; href: string; postTitle: string; choice: string; open: boolean }[];
}

/** 마이 > 내 커뮤니티 활동. 비로그인은 null. */
export async function loadMyActivity(): Promise<MyActivity | null> {
  await connection();
  if (isLiveData()) return loadLiveMyActivity();
  const now = Date.now();
  const { posts, myVotes, persona } = await loadPosts(now);
  if (!persona.viewer) return null;
  const newest = (a: { created_at: string }, b: { created_at: string }) => Date.parse(b.created_at) - Date.parse(a.created_at);
  return {
    posts: posts
      .filter((p) => p.persona_id === persona.id)
      .sort(newest)
      .map((p) => {
        const poll = buildPoll(p, myVotes[p.id] ?? null, now);
        return {
          id: p.id,
          href: `/community/${p.id}`,
          typeLabel: POST_TYPES.find((t) => t.code === p.type)!.label,
          title: p.title,
          timeText: formatRelative(p.created_at, now),
          commentCount: p.comments.length,
          poll: poll && { open: poll.open, total: poll.total },
        };
      }),
    comments: posts
      .flatMap((p) => p.comments.filter((c) => c.persona_id === persona.id).map((c) => ({ c, p })))
      .sort((a, b) => newest(a.c, b.c))
      .map(({ c, p }) => ({ id: c.id, href: `/community/${p.id}`, postTitle: p.title, body: c.body, timeText: formatRelative(c.created_at, now) })),
    votes: posts.flatMap((p) => {
      const poll = buildPoll(p, myVotes[p.id] ?? null, now);
      const choice = poll?.options.find((o) => o.mine);
      return poll && choice ? [{ postId: p.id, href: `/community/${p.id}`, postTitle: p.title, choice: choice.label, open: poll.open }] : [];
    }),
  };
}
