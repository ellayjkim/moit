"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData, PAUSED_TEXT } from "@/lib/participant/api/live-mode";
import { communityHref, validateDraft } from "./build-community";
import { getCommunityPosts, getCommunityStore, writeCommunityStore } from "./source";
import { addComment, addPost, closePoll, editPost, hasVotesOn, kstLocalToIso, newId, removeComment, removePost, type StoredPoll } from "./store";
import type { PostType } from "./demo-posts";
import { DEMO_VOTES_COOKIE, getAllVotes, parseVoteStore } from "./votes";

const POST_ID = /^post-[a-z0-9-]{1,74}$/;

/**
 * 시연용 투표·변경·취소 (Server Action). 로그인한 시연용 이용자만, 마감 전 투표에만 반영한다.
 * 연동 후에는 Codex 투표 API가 같은 규칙(단일 선택, 마감 전 변경·취소)을 서버에서 검증한다.
 */
export async function voteOnPoll(formData: FormData) {
  if (isLiveData()) redirect("/community"); // 서버 API 전 — 운영에서는 쓰지 않는다
  const postId = String(formData.get("postId") ?? "");
  const optionId = String(formData.get("optionId") ?? "");
  const cancel = formData.get("cancel") === "1";

  const persona = await getDemoPersona();
  if (!persona.viewer) return;
  const now = Date.now();
  const post = (await getCommunityPosts(now)).find((p) => p.id === postId);
  const poll = post?.poll;
  if (!poll || poll.closed_by_author || Date.parse(poll.closes_at) <= now) return;
  if (!cancel && !poll.options.some((o) => o.id === optionId)) return;

  const store = await cookies();
  const votes = parseVoteStore(store.get(DEMO_VOTES_COOKIE)?.value);
  const mine = { ...(votes[persona.id] ?? {}) };
  if (cancel) delete mine[postId];
  else mine[postId] = optionId;
  votes[persona.id] = mine;
  store.set(DEMO_VOTES_COOKIE, JSON.stringify(votes), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
}

export interface ComposeState {
  errors: string[];
}

/**
 * 글쓰기·고치기 양식 읽기 + 화면과 같은 규칙(validateDraft)으로 다시 검사.
 * pollLocked면 투표 칸은 읽지 않는다(첫 투표 이후 질문·선택지 잠금).
 */
function readDraft(formData: FormData, now: number, pollLocked: boolean) {
  const text = (name: string) => String(formData.get(name) ?? "");
  const type: PostType = text("type") === "survey" ? "survey" : "plan";
  const withPoll = !pollLocked && text("withPoll") === "1";
  const draft = {
    title: text("title"),
    body: text("body"),
    poll: withPoll ? { question: text("question"), options: formData.getAll("option").map(String), closesAt: text("closesAt") } : null,
  };
  const errors = validateDraft(draft);
  const closesAt = draft.poll?.closesAt ? kstLocalToIso(draft.poll.closesAt) : null;
  if (draft.poll?.closesAt && (!closesAt || Date.parse(closesAt) <= now)) errors.push("투표 마감 일시는 지금 이후로 골라 주세요.");
  const poll: StoredPoll | null =
    draft.poll && closesAt
      ? { question: draft.poll.question.trim(), options: draft.poll.options.map((o) => o.trim()).filter(Boolean), closes_at: closesAt }
      : null;
  return { errors, type, title: draft.title.trim(), body: draft.body.trim(), poll };
}

/**
 * 글쓰기 (Server Action, 시연용). 저장한 뒤 새 글로 이동한다.
 * 연동 후에는 Codex 글 작성 API로 바꾼다.
 */
export async function createPost(_prev: ComposeState, formData: FormData): Promise<ComposeState> {
  if (isLiveData()) return { errors: [PAUSED_TEXT.community] };
  const persona = await getDemoPersona();
  if (!persona.viewer || !persona.nickname) return { errors: ["로그인하면 글을 쓸 수 있어요."] };
  const now = Date.now();
  const draft = readDraft(formData, now, false);
  if (draft.errors.length > 0) return { errors: draft.errors };

  const id = `post-${newId(now)}`;
  const store = await getCommunityStore();
  await writeCommunityStore(
    addPost(store, {
      id,
      persona: persona.id,
      author: persona.nickname,
      verified: persona.viewer.student_verified,
      type: draft.type,
      title: draft.title,
      body: draft.body,
      created_at: new Date(now).toISOString(),
      poll: draft.poll,
    }),
  );
  redirect(`/community/${id}?posted=1`);
}

/**
 * 내 글 고치기 (Server Action, 시연용). 제목·본문·게시판은 언제든, 투표는 표가 하나도 없을 때만 바꾼다.
 * 연동 후에는 Codex 글 수정 API가 같은 잠금 규칙을 서버에서 검증한다.
 */
export async function updatePost(_prev: ComposeState, formData: FormData): Promise<ComposeState> {
  if (isLiveData()) return { errors: [PAUSED_TEXT.community] };
  const postId = String(formData.get("postId") ?? "");
  const persona = await getDemoPersona();
  const [store, allVotes] = await Promise.all([getCommunityStore(), getAllVotes()]);
  const post = store.posts.find((p) => p.id === postId && p.persona === persona.id);
  if (!persona.viewer || !post) return { errors: ["내가 쓴 글만 고칠 수 있어요."] };

  const now = Date.now();
  const pollLocked = post.poll !== null && (hasVotesOn(allVotes, postId) || post.poll_closed_at !== undefined);
  const draft = readDraft(formData, now, pollLocked);
  if (draft.errors.length > 0) return { errors: draft.errors };

  await writeCommunityStore(
    editPost(
      store,
      postId,
      persona.id,
      { type: draft.type, title: draft.title, body: draft.body, poll: pollLocked ? "keep" : draft.poll },
      new Date(now).toISOString(),
    ),
  );
  redirect(`/community/${postId}?edited=1`);
}

/** 작성자 투표 마감 (Server Action, 시연용). 마감 후에는 다시 열 수 없다. */
export async function closePollEarly(formData: FormData) {
  if (isLiveData()) redirect("/community");
  const postId = String(formData.get("postId") ?? "");
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  if (persona.viewer && store.posts.some((p) => p.id === postId && p.persona === persona.id && p.poll)) {
    await writeCommunityStore(closePoll(store, postId, persona.id, new Date().toISOString()));
  }
  redirect(POST_ID.test(postId) ? `/community/${postId}` : "/community");
}


/** 댓글 등록 (Server Action, 시연용). 300자까지. 연동 후에는 Codex 댓글 API로 바꾼다. */
export async function submitComment(formData: FormData) {
  if (isLiveData()) redirect("/community");
  const postId = String(formData.get("postId") ?? "");
  if (!POST_ID.test(postId)) redirect("/community");
  const body = String(formData.get("body") ?? "").trim();
  const persona = await getDemoPersona();
  const now = Date.now();
  const post = (await getCommunityPosts(now)).find((p) => p.id === postId);
  if (!post) redirect("/community");
  if (persona.viewer && persona.nickname && body && body.length <= 300) {
    const store = await getCommunityStore();
    await writeCommunityStore(
      addComment(store, { id: newId(now), persona: persona.id, author: persona.nickname, post: postId, body, created_at: new Date(now).toISOString() }),
    );
  }
  redirect(`/community/${postId}`);
}

/** 내 글 삭제 (댓글도 함께). 내가 쓴 글이 아니면 아무것도 하지 않는다. */
export async function deletePost(formData: FormData) {
  if (isLiveData()) redirect("/community");
  const postId = String(formData.get("postId") ?? "");
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  const post = store.posts.find((p) => p.id === postId && p.persona === persona.id);
  if (!post) redirect(POST_ID.test(postId) ? `/community/${postId}` : "/community");
  await writeCommunityStore(removePost(store, postId, persona.id));
  redirect(communityHref({ type: post.type, sort: "new" }));
}

/** 내 댓글 삭제 */
export async function deleteComment(formData: FormData) {
  if (isLiveData()) redirect("/community");
  const postId = String(formData.get("postId") ?? "");
  const commentId = String(formData.get("commentId") ?? "");
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  if (store.comments.some((c) => c.id === commentId && c.persona === persona.id)) {
    await writeCommunityStore(removeComment(store, commentId, persona.id));
  }
  redirect(POST_ID.test(postId) ? `/community/${postId}` : "/community");
}
