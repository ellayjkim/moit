// 운영 P2 조회 (서버 전용) — 커뮤니티·번개팟·차단 목록. Codex `@/lib/supabase/p2` 서버 함수를 부르고 화면 모델로 바꾼다(p2-map.ts).
// 서버 컴포넌트에서 쓰는 읽기 전용이다. 쓰기는 각 Server Action에서 p2 모듈을 직접 부른다.
// 차단·신고 거르기는 서버가 이미 했다(차단 작성자 제외, 내가 신고한 글 제외, 신고한 댓글·메시지는 reported_by_me).
import { connection } from "next/server";
import {
  buildPostDetail,
  formatRelative,
  POST_TYPES,
  type CommunityQuery,
  type PostDetailView,
  type PostListItem,
} from "@/lib/participant/community/build-community";
import type { ChatMessage } from "@/lib/participant/chat/demo-messages";
import type { ResolvedTarget } from "@/lib/participant/safety/targets";
import type { CommentDto, CommunityPostDto, P2Cursor, ReportTarget } from "./p2-contract";
import { categoryFromApi, categoryToApi, LIVE_ME, messageFromApi, postFromApi, postListItemFromApi } from "./p2-map";

/** 서버 응답 이상으로 무한히 돌지 않게 */
const MAX_PAGES = 20;

function warn(where: string, code: string) {
  console.error(`[participant/live-p2] ${where}: ${code}`);
}

const p2 = () => import("@/lib/supabase/p2");

/** 커뮤니티 목록 (서버 정렬·차단 거르기 그대로). 실패하면 그때까지 읽은 것만 */
export async function loadLiveCommunityList(query: CommunityQuery): Promise<PostListItem[]> {
  await connection();
  const { listCommunityPosts } = await p2();
  const now = Date.now();
  const items: PostListItem[] = [];
  let cursor: P2Cursor | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await listCommunityPosts({ category: categoryToApi(query.type), sort: query.sort, ...(cursor ? { cursor } : {}) });
    if ("error" in res) {
      warn("listCommunityPosts", res.error.code);
      break;
    }
    items.push(...res.data.items.map((p) => postListItemFromApi(p, now)));
    if (!res.data.next_cursor) break;
    cursor = res.data.next_cursor;
  }
  return items;
}

async function loadAllComments(postId: string): Promise<CommentDto[]> {
  const { listCommunityComments } = await p2();
  const all: CommentDto[] = [];
  let cursor: P2Cursor | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await listCommunityComments(postId, cursor ? { cursor } : undefined);
    if ("error" in res) {
      warn("listCommunityComments", res.error.code);
      break;
    }
    all.push(...res.data.items);
    if (!res.data.next_cursor) break;
    cursor = res.data.next_cursor;
  }
  // 화면은 오래된 순. 페이지 순서와 관계없이 ID 중복 없이 정렬한다.
  const byId = new Map(all.map((c) => [c.id, c]));
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
}

async function getPost(postId: string): Promise<CommunityPostDto | null> {
  const { getCommunityPost } = await p2();
  const res = await getCommunityPost(postId);
  if ("error" in res) {
    if (res.error.code !== "NOT_FOUND") warn("getCommunityPost", res.error.code);
    return null;
  }
  return res.data;
}

export interface LivePostDetail {
  view: PostDetailView;
  /** 작성자 결과: 내가 쓴 글의 투표에서 누가 무엇을 골랐는지 (작성자 전용 조회) */
  authorResults: { nickname: string; choice: string }[] | null;
  pollId: string | null;
}

/** 글 상세 + 댓글 전체. 볼 수 없는 글은 null */
export async function loadLivePost(postId: string): Promise<LivePostDetail | null> {
  await connection();
  const dto = await getPost(postId);
  if (!dto) return null;
  const comments = await loadAllComments(postId);
  const { post, myChoice, reportedCommentIds } = postFromApi(dto, comments);
  const view = buildPostDetail(post, myChoice, Date.now(), reportedCommentIds, LIVE_ME);

  let authorResults: LivePostDetail["authorResults"] = null;
  if (view.mine && dto.poll) {
    const { listPollResponses } = await p2();
    const res = await listPollResponses(dto.poll.id);
    const labels = new Map(dto.poll.options.map((o) => [o.id, o.label]));
    if ("error" in res) warn("listPollResponses", res.error.code);
    else authorResults = res.data.flatMap((r) => (labels.has(r.option_id) ? [{ nickname: r.nickname, choice: labels.get(r.option_id)! }] : []));
  }
  return { view, authorResults, pollId: dto.poll?.id ?? null };
}

/** 글 고치기 화면. 내 글이 아니면 null */
export async function loadLiveEditablePost(postId: string) {
  await connection();
  const dto = await getPost(postId);
  if (!dto || !dto.author.mine) return null;
  const kstLocal = (iso: string) => new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 16);
  return {
    postId: dto.id,
    type: categoryFromApi(dto.category),
    title: dto.title,
    body: dto.body,
    poll: dto.poll && {
      question: dto.poll.question,
      options: [...dto.poll.options].sort((a, b) => a.sort_order - b.sort_order).map((o) => o.label),
      closesAt: kstLocal(dto.poll.closes_at),
    },
    // 첫 응답 이후(모두 취소해도) 또는 마감한 투표는 질문·선택지를 고칠 수 없다
    pollLocked: dto.poll !== null && (dto.poll.locked || !dto.poll.open),
  };
}

/**
 * 마이 > 내 커뮤니티 활동. 실패하면 null.
 * 참여한 투표는 서버가 고른 선택지 id만 주므로, 글 상세에서 선택지 이름을 찾는다(못 찾으면 '참여함').
 */
export async function loadLiveMyActivity() {
  await connection();
  const { listMyCommunityActivity } = await p2();
  const res = await listMyCommunityActivity();
  if ("error" in res) {
    if (res.error.code !== "UNAUTHENTICATED") warn("listMyCommunityActivity", res.error.code);
    return null;
  }
  const now = Date.now();
  const voted = res.data.voted_posts ?? [];
  const details = await Promise.all(voted.map((v) => getPost(v.id)));
  return {
    posts: res.data.posts.map((p) => ({
      id: p.id,
      href: `/community/${p.id}`,
      typeLabel: POST_TYPES.find((t) => t.code === categoryFromApi(p.category))!.label,
      title: p.title,
      timeText: formatRelative(p.created_at, now),
      commentCount: p.comment_count,
      poll: p.poll && { open: p.poll.open, total: p.poll.total_votes },
    })),
    comments: res.data.comments.map((c) => ({
      id: c.id,
      href: `/community/${c.post_id}`,
      postTitle: c.post_title,
      body: c.body,
      timeText: formatRelative(c.created_at, now),
    })),
    votes: voted.map((v, i) => ({
      postId: v.id,
      href: `/community/${v.id}`,
      postTitle: v.title,
      choice: details[i]?.poll?.options.find((o) => o.id === v.poll.my_option_id)?.label ?? "참여함",
      open: v.poll.open,
    })),
  };
}

export interface LiveChat {
  messages: ChatMessage[];
  /** 서버가 판단한 쓰기 가능 여부. null이면 읽지 못함(비로그인·권한 없음) */
  access: { state: "open" | "read_only"; reason: "scheduled_end_unconfirmed" | "ended" | "canceled" | null } | null;
}

/** 번개팟 최신 스냅샷(서버가 최신 30개를 오래된 순으로 준다). 비로그인·권한 없음은 빈 목록 */
export async function loadLiveChat(eventId: string): Promise<LiveChat> {
  await connection();
  const { listEventMessages } = await p2();
  const res = await listEventMessages(eventId);
  if ("error" in res) {
    if (res.error.code !== "UNAUTHENTICATED" && res.error.code !== "NOT_FOUND") warn("listEventMessages", res.error.code);
    return { messages: [], access: null };
  }
  return { messages: res.data.messages.map(messageFromApi), access: { state: res.data.access.state, reason: res.data.access.reason } };
}

/** 마이 > 차단한 사용자. key는 해제에 쓰는 blocked_user_id (화면에는 닉네임만) */
export async function loadLiveBlocks(): Promise<{ key: string; nickname: string }[]> {
  await connection();
  const { listMyBlocks } = await p2();
  const res = await listMyBlocks();
  if ("error" in res) {
    if (res.error.code !== "UNAUTHENTICATED") warn("listMyBlocks", res.error.code);
    return [];
  }
  return res.data.map((b) => ({ key: b.blocked_user_id, nickname: b.nickname }));
}

/**
 * 신고·차단 대상 확인 (운영). 대상 문자열을 실제 글·댓글·메시지로 풀어 작성자와 미리보기를 얻는다.
 * 번개팟 메시지는 최신 스냅샷(30개) 안에서만 찾는다 — 화면에 보이는 메시지만 신고할 수 있으므로 충분하다.
 */
export async function resolveLiveTarget(target: string): Promise<ResolvedTarget | null> {
  const [kind, a, b] = target.split(":");
  if (kind === "chat") {
    const m = (await loadLiveChat(a)).messages.find((x) => x.id === b);
    if (!m || m.deleted || m.hidden) return null;
    return { target, kind, author: m.author, preview: m.body, backHref: `/events/${a}/chat`, reportedByMe: m.reported_by_me === true };
  }
  const post = await getPost(a);
  if (!post) return null;
  if (kind === "post") return { target, kind, author: post.author.nickname, preview: post.title, backHref: `/community/${post.id}` };
  const c = (await loadAllComments(a)).find((x) => x.id === b);
  if (!c || c.state !== "visible") return null;
  return { target, kind: "comment", author: c.author.nickname, preview: c.body ?? "", backHref: `/community/${post.id}`, reportedByMe: c.reported_by_me };
}

/** 대상 문자열 → 서버 신고 대상 */
export function liveReportTarget(target: string): ReportTarget | null {
  const [kind, a, b] = target.split(":");
  if (kind === "post" && a && !b) return { target_type: "community_post", target_id: a };
  if (kind === "comment" && b) return { target_type: "community_comment", target_id: b };
  if (kind === "chat" && b) return { target_type: "event_message", target_id: b };
  return null;
}
