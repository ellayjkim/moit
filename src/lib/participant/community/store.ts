// 시연용 커뮤니티 글·댓글 저장 (쿠키, 순수 함수). 로그인·DB 연동 후에는 Codex의 글·댓글 API로 바꾼다.
// 같은 브라우저에서 시연용 이용자를 바꿔도 서로의 글·댓글이 보이도록 이용자별이 아니라 하나의 목록에 둔다.
// 쿠키 한 개는 4KB 안팎이라 압축해 나눠 담고(chunked-cookie), 넘치면 오래된 것부터 뺀다.
import { packWithin, unpackChunks } from "@/lib/participant/demo/chunked-cookie";
import type { CommunityPost, PostType } from "./demo-posts";

export const DEMO_COMMUNITY_COOKIE = "moit_demo_community";
/** 요청 헤더 한도(번개팟 등 다른 시연 쿠키 포함)를 생각해 2조각(약 7KB)까지 */
export const COMMUNITY_COOKIE_CHUNKS = 2;

/** 시연 저장 한도 (제품 규칙은 validateDraft — 본문 2,000자, 댓글 300자) */
export const DEMO_LIMITS = { posts: 12, comments: 40, body: 2000, comment: 300 } as const;

export interface StoredPoll {
  question: string;
  options: string[];
  closes_at: string;
}

export interface StoredPost {
  id: string;
  persona: string;
  author: string;
  verified: boolean;
  type: PostType;
  title: string;
  body: string;
  created_at: string;
  poll: StoredPoll | null;
  /** 마지막으로 고친 시각 */
  edited_at?: string;
  /** 작성자가 투표를 먼저 마감한 시각 */
  poll_closed_at?: string;
}

export interface StoredComment {
  id: string;
  persona: string;
  author: string;
  post: string;
  body: string;
  created_at: string;
}

export interface CommunityStore {
  posts: StoredPost[];
  comments: StoredComment[];
}

export const EMPTY_STORE: CommunityStore = { posts: [], comments: [] };

const POST_ID = /^post-u[a-z0-9]{4,30}$/;
const COMMENT_ID = /^u[a-z0-9]{4,30}$/;
const TARGET_POST_ID = /^post-[a-z0-9-]{1,74}$/;
const PERSONA = /^[a-z0-9-]{1,40}$/;

const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const iso = (v: unknown): v is string => str(v, 40) && !Number.isNaN(Date.parse(v));

function sanitizePoll(v: unknown): StoredPoll | null | undefined {
  if (v === null) return null;
  if (!v || typeof v !== "object") return undefined;
  const p = v as Record<string, unknown>;
  if (!str(p.question, 60) || !iso(p.closes_at) || !Array.isArray(p.options)) return undefined;
  const options = p.options.filter((o): o is string => str(o, 30));
  if (options.length < 2 || options.length > 6 || options.length !== p.options.length) return undefined;
  return { question: p.question, options, closes_at: p.closes_at };
}

function sanitizePost(v: unknown): StoredPost | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const poll = sanitizePoll(p.poll);
  if (
    !str(p.id, 40) || !POST_ID.test(p.id) ||
    !str(p.persona, 40) || !PERSONA.test(p.persona) ||
    !str(p.author, 20) ||
    (p.type !== "plan" && p.type !== "survey") ||
    !str(p.title, 60) ||
    !str(p.body, DEMO_LIMITS.body) ||
    !iso(p.created_at) ||
    poll === undefined ||
    (p.edited_at !== undefined && !iso(p.edited_at)) ||
    (p.poll_closed_at !== undefined && !iso(p.poll_closed_at))
  ) {
    return null;
  }
  return {
    id: p.id,
    persona: p.persona,
    author: p.author,
    verified: p.verified === true,
    type: p.type,
    title: p.title,
    body: p.body,
    created_at: p.created_at,
    poll,
    ...(p.edited_at !== undefined && { edited_at: p.edited_at as string }),
    ...(poll && p.poll_closed_at !== undefined && { poll_closed_at: p.poll_closed_at as string }),
  };
}

function sanitizeComment(v: unknown): StoredComment | null {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  if (
    !str(c.id, 40) || !COMMENT_ID.test(c.id) ||
    !str(c.persona, 40) || !PERSONA.test(c.persona) ||
    !str(c.author, 20) ||
    !str(c.post, 80) || !TARGET_POST_ID.test(c.post) ||
    !str(c.body, DEMO_LIMITS.comment) ||
    !iso(c.created_at)
  ) {
    return null;
  }
  return { id: c.id, persona: c.persona, author: c.author, post: c.post, body: c.body, created_at: c.created_at };
}

/** 쿠키 조각들을 이어 풀어낸다. 형식이 틀린 항목은 버린다. */
export function decodeCommunityStore(chunks: ReadonlyArray<string | undefined>): CommunityStore {
  return sanitizeCommunityStore(unpackChunks(chunks));
}

export function sanitizeCommunityStore(value: unknown): CommunityStore {
  if (!value || typeof value !== "object") return { posts: [], comments: [] };
  const v = value as Record<string, unknown>;
  const posts = (Array.isArray(v.posts) ? v.posts : []).map(sanitizePost).filter((p): p is StoredPost => p !== null);
  const comments = (Array.isArray(v.comments) ? v.comments : [])
    .map(sanitizeComment)
    .filter((c): c is StoredComment => c !== null);
  return { posts: dedupe(posts), comments: dedupe(comments) };
}

function dedupe<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

const byNewest = <T extends { created_at: string }>(a: T, b: T) => Date.parse(b.created_at) - Date.parse(a.created_at);

/**
 * 쿠키에 담을 조각들. 개수 한도와 쿠키 용량을 넘으면 가장 오래된 글·댓글부터 뺀다.
 * 지워진 글의 댓글도 함께 정리한다.
 */
export function encodeCommunityStore(store: CommunityStore): { chunks: string[]; store: CommunityStore } {
  const start: CommunityStore = {
    posts: [...store.posts].sort(byNewest).slice(0, DEMO_LIMITS.posts),
    comments: [...store.comments].sort(byNewest).slice(0, DEMO_LIMITS.comments),
  };
  const { chunks, value } = packWithin(start, COMMUNITY_COOKIE_CHUNKS, ({ posts, comments }) => {
    // 더 오래된 쪽을 하나 뺀다
    const lastPost = posts.at(-1);
    const lastComment = comments.at(-1);
    if (!lastPost && !lastComment) return null;
    if (lastPost && (!lastComment || Date.parse(lastPost.created_at) <= Date.parse(lastComment.created_at))) {
      return { posts: posts.slice(0, -1), comments: comments.filter((c) => c.post !== lastPost.id) };
    }
    return { posts, comments: comments.slice(0, -1) };
  });
  return { chunks, store: value ?? { posts: [], comments: [] } };
}

export function addPost(store: CommunityStore, post: StoredPost): CommunityStore {
  return { ...store, posts: [post, ...store.posts.filter((p) => p.id !== post.id)] };
}

export function addComment(store: CommunityStore, comment: StoredComment): CommunityStore {
  return { ...store, comments: [comment, ...store.comments.filter((c) => c.id !== comment.id)] };
}

/** 내가 쓴 글만 지운다. 그 글의 댓글도 함께 지운다. */
export function removePost(store: CommunityStore, postId: string, persona: string): CommunityStore {
  if (!store.posts.some((p) => p.id === postId && p.persona === persona)) return store;
  return { posts: store.posts.filter((p) => p.id !== postId), comments: store.comments.filter((c) => c.post !== postId) };
}

/** 내가 쓴 글 고치기. 투표는 pollChange가 "keep"이면 그대로(첫 투표 이후 잠금), 아니면 바꾸거나(null이면 뺀다) */
export function editPost(
  store: CommunityStore,
  postId: string,
  persona: string,
  patch: { type: PostType; title: string; body: string; poll: StoredPoll | null | "keep" },
  nowIso: string,
): CommunityStore {
  return {
    ...store,
    posts: store.posts.map((p) => {
      if (p.id !== postId || p.persona !== persona) return p;
      const next: StoredPost = { ...p, type: patch.type, title: patch.title, body: patch.body, edited_at: nowIso };
      if (patch.poll !== "keep") {
        next.poll = patch.poll;
        delete next.poll_closed_at;
      }
      return next;
    }),
  };
}

/** 작성자 투표 마감. 내가 쓴 글이고 아직 마감하지 않은 투표만 */
export function closePoll(store: CommunityStore, postId: string, persona: string, nowIso: string): CommunityStore {
  return {
    ...store,
    posts: store.posts.map((p) =>
      p.id === postId && p.persona === persona && p.poll && !p.poll_closed_at ? { ...p, poll_closed_at: nowIso } : p,
    ),
  };
}

/** 이 글에 표가 하나라도 있으면 질문·선택지를 잠근다 (UI_GUIDE 6장) */
export function hasVotesOn(allVotes: Readonly<Record<string, Readonly<Record<string, string>>>>, postId: string): boolean {
  return Object.values(allVotes).some((votes) => votes[postId] !== undefined);
}

/** ISO 시각 → datetime-local 값(KST) */
export function isoToKstLocal(value: string): string {
  return new Date(Date.parse(value) + 9 * 3_600_000).toISOString().slice(0, 16);
}

/** 내가 쓴 댓글만 지운다. */
export function removeComment(store: CommunityStore, commentId: string, persona: string): CommunityStore {
  return { ...store, comments: store.comments.filter((c) => !(c.id === commentId && c.persona === persona)) };
}

/** 시연 글·댓글 id. 시각 + 난수 (영문 소문자·숫자) */
export function newId(now: number, random: () => number = Math.random): string {
  return `u${now.toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, "0")}`;
}

/** datetime-local 값(KST로 본다)을 ISO 문자열로. 형식이 틀리면 null. */
export function kstLocalToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const iso = `${value}:00+09:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/**
 * 기본 시연 글에 저장한 글·댓글을 합친다. 새 글은 표 0개에서 시작하고(투표는 moit_demo_votes에 따로),
 * 댓글은 글마다 시간순으로 붙인다. 없는 글에 단 댓글은 버린다.
 */
export function mergeCommunity(base: readonly CommunityPost[], store: CommunityStore): CommunityPost[] {
  const stored: CommunityPost[] = store.posts.map((p) => ({
    id: p.id,
    type: p.type,
    author: p.author,
    author_verified_student: p.verified,
    title: p.title,
    body: p.body,
    created_at: p.created_at,
    poll: p.poll && {
      question: p.poll.question,
      options: p.poll.options.map((label, i) => ({ id: `o${i + 1}`, label, votes: 0 })),
      closes_at: p.poll.closes_at,
      closed_by_author: p.poll_closed_at !== undefined,
    },
    comments: [],
    is_demo: true,
    persona_id: p.persona,
    ...(p.edited_at && { edited_at: p.edited_at }),
  }));
  return [...stored, ...base].map((post) => {
    const extra = store.comments
      .filter((c) => c.post === post.id)
      .map((c) => ({ id: c.id, author: c.author, body: c.body, created_at: c.created_at, persona_id: c.persona }));
    if (extra.length === 0) return post;
    return { ...post, comments: [...post.comments, ...extra].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)) };
  });
}

/**
 * 이 브라우저에서 쓴 글의 표: 기준값이 없으므로 다른 시연용 이용자들이 이 브라우저에서 던진 표를 센다.
 * 내 표는 buildPoll이 따로 더하므로 여기서 뺀다. 기본 시연 글은 기준값을 그대로 쓴다.
 */
export function applyBrowserVotes(
  posts: readonly CommunityPost[],
  allVotes: Readonly<Record<string, Readonly<Record<string, string>>>>,
  me: string,
): CommunityPost[] {
  return posts.map((post) => {
    if (!post.persona_id || !post.poll) return post;
    const choices = Object.entries(allVotes)
      .filter(([persona]) => persona !== me)
      .map(([, votes]) => votes[post.id]);
    return {
      ...post,
      poll: { ...post.poll, options: post.poll.options.map((o) => ({ ...o, votes: choices.filter((c) => c === o.id).length })) },
    };
  });
}

/** 작성자 결과: 내가 쓴 글의 투표에서 누가 무엇을 골랐는지 (작성자에게만 보여 준다) */
export function authorPollResults(
  post: CommunityPost,
  allVotes: Readonly<Record<string, Readonly<Record<string, string>>>>,
  nicknameOf: (persona: string) => string | null,
): { nickname: string; choice: string }[] {
  if (!post.poll) return [];
  const labels = new Map(post.poll.options.map((o) => [o.id, o.label]));
  return Object.entries(allVotes).flatMap(([persona, votes]) => {
    const label = labels.get(votes[post.id] ?? "");
    const nickname = nicknameOf(persona);
    return label && nickname ? [{ nickname, choice: label }] : [];
  });
}
