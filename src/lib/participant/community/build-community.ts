// 커뮤니티 뷰 모델 (UI_GUIDE 6장). 투표는 단일 선택, 공개 결과는 선택지별 건수·비율만 보여 준다.
// 개인별 응답 목록은 작성자 전용(Codex 집계)이라 이 화면에서는 보여 주지 않는다.
import { toKstDate, toMs } from "@/lib/shared/event-state/kst";
import { formatMonthDayWeekdayTime } from "@/lib/participant/format";
import type { CommunityPost, PostType } from "./demo-posts";

export const POST_TYPES: ReadonlyArray<{ code: PostType; label: string }> = [
  { code: "plan", label: "함께 기획하기" },
  { code: "survey", label: "사전 수요조사" },
];

export type CommunitySort = "new" | "poll";

export interface CommunityQuery {
  type: PostType;
  sort: CommunitySort;
}

export function parseCommunityQuery(sp: Record<string, string | string[] | undefined>): CommunityQuery {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return {
    type: first(sp.type) === "survey" ? "survey" : "plan",
    sort: first(sp.sort) === "poll" ? "poll" : "new",
  };
}

export function communityHref(q: CommunityQuery): string {
  const p = new URLSearchParams();
  if (q.type !== "plan") p.set("type", q.type);
  if (q.sort !== "new") p.set("sort", q.sort);
  const s = p.toString();
  return s ? `/community?${s}` : "/community";
}

/** '2시간 전', '어제', '3일 전', 그 이상은 'MM.DD' */
export function formatRelative(iso: string, now: number): string {
  const ms = toMs(iso);
  if (ms === null) return "";
  const diff = now - ms;
  if (diff < 60_000) return "방금 전";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}분 전`;
  const today = toKstDate(now);
  const day = toKstDate(ms);
  if (day === today) return `${Math.floor(diff / 3_600_000)}시간 전`;
  const days = Math.round((Date.parse(`${today}T00:00:00+09:00`) - Date.parse(`${day}T00:00:00+09:00`)) / 86_400_000);
  if (days === 1) return "어제";
  if (days < 7) return `${days}일 전`;
  return day.slice(5).replace("-", ".");
}

export interface PostListItem {
  id: string;
  href: string;
  author: string;
  authorVerified: boolean;
  timeText: string;
  title: string;
  excerpt: string;
  poll: { open: boolean; total: number } | null;
  commentCount: number;
}

export function buildPostList(
  posts: readonly CommunityPost[],
  query: CommunityQuery,
  myVotes: Readonly<Record<string, string>>,
  now: number,
): PostListItem[] {
  return posts
    .filter((p) => p.type === query.type && (query.sort === "new" || p.poll !== null))
    .sort((a, b) => (toMs(b.created_at) ?? 0) - (toMs(a.created_at) ?? 0))
    .map((p) => {
      const poll = p.poll ? buildPoll(p, myVotes[p.id] ?? null, now) : null;
      return {
        id: p.id,
        href: `/community/${p.id}`,
        author: p.author,
        authorVerified: p.author_verified_student,
        timeText: formatRelative(p.created_at, now),
        title: p.title,
        excerpt: p.body,
        poll: poll ? { open: poll.open, total: poll.total } : null,
        commentCount: p.comments.length,
      };
    });
}

export interface PollView {
  question: string;
  open: boolean;
  closedReason: string | null;
  total: number;
  deadlineText: string;
  myChoice: string | null;
  options: { id: string; label: string; count: number; percent: number; mine: boolean }[];
}

/** 내 표를 포함한 집계. 비율은 반올림, 0표는 0%. */
export function buildPoll(post: CommunityPost, myChoice: string | null, now: number): PollView | null {
  const poll = post.poll;
  if (!poll) return null;
  const valid = myChoice && poll.options.some((o) => o.id === myChoice) ? myChoice : null;
  const counts = poll.options.map((o) => o.votes + (o.id === valid ? 1 : 0));
  const total = counts.reduce((a, b) => a + b, 0);
  const closesAt = toMs(poll.closes_at);
  const expired = closesAt !== null && closesAt <= now;
  const open = !poll.closed_by_author && !expired;
  return {
    question: poll.question,
    open,
    closedReason: poll.closed_by_author ? "작성자가 투표를 마감했어요" : expired ? "투표 기간이 끝났어요" : null,
    total,
    deadlineText: closesAt === null ? "" : `${formatMonthDayWeekdayTime(closesAt)} 마감`,
    myChoice: valid,
    options: poll.options.map((o, i) => ({
      id: o.id,
      label: o.label,
      count: counts[i],
      percent: total === 0 ? 0 : Math.round((counts[i] / total) * 100),
      mine: o.id === valid,
    })),
  };
}

export interface PostDetailView {
  id: string;
  typeLabel: string;
  author: string;
  authorVerified: boolean;
  timeText: string;
  /** 고친 글이면 true ('수정됨' 표시) */
  edited: boolean;
  title: string;
  body: string;
  poll: PollView | null;
  comments: { id: string; author: string; body: string | null; timeText: string; mine: boolean }[];
  /** 이 브라우저에서 내가 쓴 글 (삭제·작성자 결과) */
  mine: boolean;
}

/** 신고·차단 반영: 차단한 사용자의 글·댓글은 빼고, 내가 신고한 글은 목록에서 빼고 댓글은 나에게만 가린다 */
export interface ViewerSafety {
  blocked: ReadonlySet<string>;
  reported: ReadonlySet<string>;
}

export function visiblePosts(posts: readonly CommunityPost[], safety: ViewerSafety): CommunityPost[] {
  return posts.filter((p) => !safety.blocked.has(p.author) && !safety.reported.has(`post:${p.id}`));
}

export function applyCommentSafety(post: CommunityPost, safety: ViewerSafety) {
  const kept = post.comments.filter((c) => !safety.blocked.has(c.author));
  return {
    post: { ...post, comments: kept },
    reportedCommentIds: kept.filter((c) => safety.reported.has(`comment:${post.id}:${c.id}`)).map((c) => c.id),
    blockedCommentCount: post.comments.length - kept.length,
  };
}

export function buildPostDetail(
  post: CommunityPost,
  myChoice: string | null,
  now: number,
  reportedCommentIds: readonly string[] = [],
  me: string | null = null,
): PostDetailView {
  return {
    id: post.id,
    typeLabel: POST_TYPES.find((t) => t.code === post.type)!.label,
    author: post.author,
    authorVerified: post.author_verified_student,
    timeText: formatRelative(post.created_at, now),
    edited: post.edited_at !== undefined,
    title: post.title,
    body: post.body,
    poll: buildPoll(post, myChoice, now),
    comments: post.comments.map((c) => ({
      id: c.id,
      author: c.author,
      body: reportedCommentIds.includes(c.id) ? null : c.body,
      timeText: formatRelative(c.created_at, now),
      mine: me !== null && c.persona_id === me,
    })),
    mine: me !== null && post.persona_id === me,
  };
}

/** 글쓰기 검증 (UI_GUIDE 6장: 투표 0~1개, 단일 선택, 선택지 2~6개) */
export function validateDraft(draft: {
  title: string;
  body: string;
  poll: { question: string; options: string[]; closesAt: string } | null;
}): string[] {
  const errors: string[] = [];
  if (!draft.title.trim()) errors.push("제목을 입력해 주세요.");
  if (draft.title.trim().length > 60) errors.push("제목은 60자까지 쓸 수 있어요.");
  if (!draft.body.trim()) errors.push("본문을 입력해 주세요.");
  if (draft.body.trim().length > 2000) errors.push("본문은 2,000자까지 쓸 수 있어요.");
  if (draft.poll) {
    const options = draft.poll.options.map((o) => o.trim()).filter(Boolean);
    if (!draft.poll.question.trim()) errors.push("투표 질문을 입력해 주세요.");
    if (draft.poll.question.trim().length > 60) errors.push("투표 질문은 60자까지 쓸 수 있어요.");
    if (options.some((o) => o.length > 30)) errors.push("선택지는 30자까지 쓸 수 있어요.");
    if (options.length < 2 || options.length > 6) errors.push("선택지는 2~6개로 만들어 주세요.");
    if (new Set(options).size !== options.length) errors.push("같은 선택지가 있어요.");
    if (!draft.poll.closesAt) errors.push("투표 마감 일시를 골라 주세요.");
  }
  return errors;
}
