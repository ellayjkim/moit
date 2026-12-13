// P2 서버 응답(Codex 공식 p2-contract) ↔ 지금 화면 모델 변환. 순수 함수.
// 화면 빌더(build-community, build-chat)는 시연 데이터 모양을 그대로 받으므로, 운영 응답을 그 모양으로 옮긴다.
import { formatRelative, type PostListItem } from "@/lib/participant/community/build-community";
import type { CommunityPost, PostType } from "@/lib/participant/community/demo-posts";
import type { ChatMessage } from "@/lib/participant/chat/demo-messages";
import type {
  CommentDto,
  CommunityCategory,
  CommunityPostDto,
  CommunityPostInput,
  CommunityPostSummaryDto,
  EventMessageDto,
} from "./p2-contract";

/**
 * 운영에서 '내 것'을 나타내는 표시. 화면 빌더는 persona_id === me로 내 글·댓글·메시지를 고르므로,
 * 서버가 mine=true로 준 항목에 이 값을 붙이고 빌더에는 me=LIVE_ME를 넘긴다.
 */
export const LIVE_ME = "live:me";

export function categoryFromApi(category: CommunityCategory): PostType {
  return category === "demand_survey" ? "survey" : "plan";
}

export function categoryToApi(type: PostType): CommunityCategory {
  return type === "survey" ? "demand_survey" : "planning";
}

/** 목록 카드. 정렬·차단·신고 거르기는 서버가 이미 했다. */
export function postListItemFromApi(dto: CommunityPostSummaryDto, now: number): PostListItem {
  return {
    id: dto.id,
    href: `/community/${dto.id}`,
    author: dto.author.nickname,
    authorVerified: dto.author.verified_student,
    timeText: formatRelative(dto.created_at, now),
    title: dto.title,
    excerpt: dto.excerpt,
    poll: dto.poll ? { open: dto.poll.open, total: dto.poll.total_votes } : null,
    commentCount: dto.comment_count,
  };
}

/**
 * 지운·숨긴 댓글은 시연과 같이 목록에서 뺀다. 내가 신고한 댓글은 본문이 null로 와도 남기고 따로 알려 준다(나에게만 가림).
 */
function visibleComments(comments: readonly CommentDto[]) {
  return comments.filter((c) => c.state === "visible" && (c.body !== null || c.reported_by_me));
}

/**
 * 상세 + 댓글(따로 읽은 전체 페이지) → 화면 빌더 입력 (buildPostDetail(post, myChoice, now, reportedCommentIds, LIVE_ME)).
 * 빌더는 '다른 이용자 표 + 내 표'로 집계하므로, 서버 집계(내 표 포함)에서 내 표 1개를 뺀다.
 */
export function postFromApi(
  dto: CommunityPostDto,
  allComments: readonly CommentDto[] = [],
): { post: CommunityPost; myChoice: string | null; reportedCommentIds: string[]; pollLocked: boolean } {
  const comments = visibleComments(allComments);
  const myChoice = dto.poll?.my_option_id ?? null;
  const post: CommunityPost = {
    id: dto.id,
    type: categoryFromApi(dto.category),
    author: dto.author.nickname,
    author_verified_student: dto.author.verified_student,
    title: dto.title,
    body: dto.body,
    created_at: dto.created_at,
    poll: dto.poll
      ? {
          question: dto.poll.question,
          options: [...dto.poll.options]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((o) => ({ id: o.id, label: o.label, votes: Math.max(0, o.votes - (o.id === myChoice ? 1 : 0)) })),
          closes_at: dto.poll.closes_at,
          closed_by_author: dto.poll.closed_at !== null,
        }
      : null,
    comments: comments.map((c) => ({
      id: c.id,
      author: c.author.nickname,
      body: c.body ?? "",
      created_at: c.created_at,
      ...(c.author.mine ? { persona_id: LIVE_ME } : {}),
    })),
    is_demo: false,
    ...(dto.author.mine ? { persona_id: LIVE_ME } : {}),
    ...(dto.edited_at ? { edited_at: dto.edited_at } : {}),
  };
  return {
    post,
    myChoice,
    reportedCommentIds: comments.filter((c) => c.reported_by_me).map((c) => c.id),
    pollLocked: dto.poll?.locked ?? false,
  };
}

/** 글쓰기 양식(검사를 마친 값) → 작성 요청 */
export function postInputToApi(draft: {
  type: PostType;
  title: string;
  body: string;
  poll: { question: string; options: string[]; closes_at: string } | null;
}): CommunityPostInput {
  return {
    category: categoryToApi(draft.type),
    title: draft.title,
    body: draft.body,
    ...(draft.poll ? { poll: { question: draft.poll.question, options: draft.poll.options, closes_at: draft.poll.closes_at } } : {}),
  };
}

/** 번개팟 메시지 → 화면 빌더 입력 (buildChatView(..., messages, now, LIVE_ME)) */
export function messageFromApi(dto: EventMessageDto): ChatMessage {
  return {
    id: dto.id,
    author: dto.author.nickname,
    verified_student: dto.author.verified_student,
    body: dto.body ?? "",
    created_at: dto.created_at,
    ...(dto.state === "deleted" ? { deleted: true } : {}),
    ...(dto.state === "hidden" ? { hidden: true } : {}),
    ...(dto.reported_by_me ? { reported_by_me: true } : {}),
    ...(dto.author.mine ? { persona_id: LIVE_ME } : {}),
  };
}

/**
 * 재조회(after)·실시간 알림으로 받은 메시지를 합친다. 같은 ID는 새 값(삭제·숨김 반영)으로 바꾸고 시간순으로 둔다.
 */
export function mergeMessages(current: readonly ChatMessage[], incoming: readonly ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
}
