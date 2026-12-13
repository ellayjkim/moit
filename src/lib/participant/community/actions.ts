"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { errorText } from "@/lib/participant/api/map";
import { postInputToApi } from "@/lib/participant/api/p2-map";
import type { P2ErrorCode } from "@/lib/participant/api/p2-contract";
import type { ErrorCode } from "@/types/g1-contract";
import { communityHref, validateDraft } from "./build-community";
import { getCommunityPosts, getCommunityStore, writeCommunityStore } from "./source";
import { addComment, addPost, closePoll, editPost, hasVotesOn, kstLocalToIso, newId, removeComment, removePost, type StoredPoll } from "./store";
import type { PostType } from "./demo-posts";
import { DEMO_VOTES_COOKIE, getAllVotes, parseVoteStore } from "./votes";

const POST_ID = /^post-[a-z0-9-]{1,74}$/;
/** 운영 글·댓글 ID (Postgres uuid) */
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const validPostId = (id: string) => (isLiveData() ? UUID.test(id) : POST_ID.test(id));

const p2 = () => import("@/lib/supabase/p2");

/** 운영 쓰기 실패 → 이용자 안내 문구 */
function p2ErrorText(code: ErrorCode | P2ErrorCode): string {
  if (code === "FORBIDDEN") return "가입을 마친 뒤 이용할 수 있어요. 내가 쓴 것만 고치거나 지울 수 있어요.";
  return errorText(code);
}

/** 운영 투표 ID는 글 상세에서 찾는다(화면은 글 ID만 들고 있다) */
async function livePollId(postId: string): Promise<string | null> {
  const { getCommunityPost } = await p2();
  const res = await getCommunityPost(postId);
  return "data" in res ? (res.data.poll?.id ?? null) : null;
}

/**
 * 시연용 투표·변경·취소 (Server Action). 로그인한 시연용 이용자만, 마감 전 투표에만 반영한다.
 * 연동 후에는 Codex 투표 API가 같은 규칙(단일 선택, 마감 전 변경·취소)을 서버에서 검증한다.
 */
export async function voteOnPoll(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  const optionId = String(formData.get("optionId") ?? "");
  const cancel = formData.get("cancel") === "1";
  if (isLiveData()) {
    if (!validPostId(postId)) redirect("/community");
    const pollId = await livePollId(postId);
    if (pollId && (cancel || UUID.test(optionId))) {
      const { votePoll } = await p2();
      const res = await votePoll(pollId, cancel ? null : optionId);
      if ("error" in res) redirect(`/community/${postId}?error=${res.error.code}`);
    }
    redirect(`/community/${postId}`);
  }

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
  const persona = await getDemoPersona();
  if (!persona.viewer || !persona.nickname) return { errors: ["로그인하면 글을 쓸 수 있어요."] };
  const now = Date.now();
  const draft = readDraft(formData, now, false);
  if (draft.errors.length > 0) return { errors: draft.errors };
  if (isLiveData()) {
    const { createCommunityPost } = await p2();
    const res = await createCommunityPost(postInputToApi(draft));
    if ("error" in res) return { errors: [p2ErrorText(res.error.code)] };
    redirect(`/community/${res.data.id}?posted=1`);
  }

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
  const postId = String(formData.get("postId") ?? "");
  if (isLiveData()) return updateLivePost(postId, formData);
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

/**
 * 운영 글 고치기. 잠금 여부는 서버 상세(locked·open)로 정하고, 잠긴 투표는 보내지 않는다(서버도 POLL_LOCKED로 막는다).
 * 게시판(분류)은 서버 수정 항목이 아니라 바꾸지 않는다.
 */
async function updateLivePost(postId: string, formData: FormData): Promise<ComposeState> {
  if (!UUID.test(postId)) return { errors: ["내가 쓴 글만 고칠 수 있어요."] };
  const { getCommunityPost, updateCommunityPost } = await p2();
  const current = await getCommunityPost(postId);
  if ("error" in current || !current.data.author.mine) return { errors: ["내가 쓴 글만 고칠 수 있어요."] };
  const poll = current.data.poll;
  const pollLocked = poll !== null && (poll.locked || !poll.open);
  const draft = readDraft(formData, Date.now(), pollLocked);
  if (draft.errors.length > 0) return { errors: draft.errors };
  const res = await updateCommunityPost(postId, {
    title: draft.title,
    body: draft.body,
    ...(pollLocked ? {} : { poll: draft.poll }),
  });
  if ("error" in res) return { errors: [p2ErrorText(res.error.code)] };
  redirect(`/community/${postId}?edited=1`);
}

/** 작성자 투표 마감 (Server Action). 마감 후에는 다시 열 수 없다. */
export async function closePollEarly(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  if (isLiveData()) {
    if (!validPostId(postId)) redirect("/community");
    const pollId = await livePollId(postId);
    if (pollId) {
      const { closePoll: close } = await p2();
      const res = await close(pollId);
      if ("error" in res) redirect(`/community/${postId}?error=${res.error.code}`);
    }
    redirect(`/community/${postId}`);
  }
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  if (persona.viewer && store.posts.some((p) => p.id === postId && p.persona === persona.id && p.poll)) {
    await writeCommunityStore(closePoll(store, postId, persona.id, new Date().toISOString()));
  }
  redirect(validPostId(postId) ? `/community/${postId}` : "/community");
}


/** 댓글 등록 (Server Action, 시연용). 300자까지. 연동 후에는 Codex 댓글 API로 바꾼다. */
export async function submitComment(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  if (!validPostId(postId)) redirect("/community");
  const body = String(formData.get("body") ?? "").trim();
  if (isLiveData()) {
    if (body && body.length <= 300) {
      const { addComment: add } = await p2();
      const res = await add(postId, body);
      if ("error" in res) redirect(`/community/${postId}?error=${res.error.code}`);
    }
    redirect(`/community/${postId}`);
  }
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
  const postId = String(formData.get("postId") ?? "");
  if (isLiveData()) {
    if (!validPostId(postId)) redirect("/community");
    const { deleteCommunityPost, getCommunityPost } = await p2();
    const current = await getCommunityPost(postId);
    const type = "data" in current && current.data.category === "demand_survey" ? "survey" : "plan";
    const res = await deleteCommunityPost(postId);
    if ("error" in res) redirect(`/community/${postId}?error=${res.error.code}`);
    redirect(communityHref({ type, sort: "new" }));
  }
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  const post = store.posts.find((p) => p.id === postId && p.persona === persona.id);
  if (!post) redirect(POST_ID.test(postId) ? `/community/${postId}` : "/community");
  await writeCommunityStore(removePost(store, postId, persona.id));
  redirect(communityHref({ type: post.type, sort: "new" }));
}

/** 내 댓글 삭제 */
export async function deleteComment(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  const commentId = String(formData.get("commentId") ?? "");
  if (isLiveData()) {
    if (!validPostId(postId)) redirect("/community");
    if (UUID.test(commentId)) {
      const { deleteComment: remove } = await p2();
      const res = await remove(commentId);
      if ("error" in res) redirect(`/community/${postId}?error=${res.error.code}`);
    }
    redirect(`/community/${postId}`);
  }
  const persona = await getDemoPersona();
  const store = await getCommunityStore();
  if (store.comments.some((c) => c.id === commentId && c.persona === persona.id)) {
    await writeCommunityStore(removeComment(store, commentId, persona.id));
  }
  redirect(validPostId(postId) ? `/community/${postId}` : "/community");
}
