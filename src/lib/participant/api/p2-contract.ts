// P2 커뮤니티·번개팟·신고/차단·다녀왔어요 — participant 화면이 Codex에 요청하는 서버 인터페이스 (요청안, 2026-12-12)
//
// 기준: DATA_CONTRACT 6장(P2)·8장, UI_GUIDE 6장, 지금 시연 화면이 실제로 쓰는 값.
// 이 파일은 "화면이 무엇을 받아야 하는가"만 정한다. 테이블·RLS·RPC 이름·구현 방식은 Codex가 정하고,
// 확정되면 공식 타입은 `@/types/*`에 두고 이 파일은 그것을 재수출하는 형태로 바꾼다(contract.ts와 같은 방식).
//
// 공통 원칙
// - 호출 방식은 G1과 같다: 서버 함수 직접 호출(`Result<T>`), 읽기는 writeCookies=false, Server Action 쓰기는 true.
// - 화면에는 작성자 user_id를 주지 않는다. 닉네임·인증 배지·`mine`(내가 쓴 것)만 준다.
//   차단도 user_id 대신 "이 글/댓글/메시지의 작성자"로 요청한다(서버가 작성자를 찾음).
// - 내가 차단한 사용자의 글·댓글·메시지는 서버가 목록에서 뺀다. 내가 신고한 글은 목록에서 빼고,
//   내가 신고한 댓글·메시지는 `reported_by_me: true`로 준다(화면이 '신고한 메시지예요'로 가림).
// - 삭제·숨김 댓글/메시지는 자리만 남긴다: body=null + state. 본문은 텍스트로만 렌더링한다.
// - 시각은 모두 서버 기준 ISO 문자열. 마감·쓰기 가능 여부 판단은 서버가 하고, 화면은 표시만 한다.

import type { Id, IsoTime, Page, Result } from "@/types/g1-contract";
import type { Attendance, Block, ReportBody, ReportReceipt } from "./contract";

/* ───────── 오류 코드 (기존 ErrorCode에 추가 요청) ───────── */

/**
 * - POLL_CLOSED: 마감된 투표에 응답·변경·취소 (DATA_CONTRACT 8장에 이미 있음, ErrorCode 타입에는 없음)
 * - POLL_LOCKED: 첫 응답 이후 질문·선택지 수정 시도
 * - RATE_LIMITED: 메시지·댓글 도배 제한
 */
export type P2ErrorCode = "POLL_CLOSED" | "POLL_LOCKED" | "RATE_LIMITED";

/* ───────── 공통 ───────── */

export interface AuthorDto {
  nickname: string;
  /** 대학생 인증 배지 (공개 범위는 합의된 대로) */
  verified_student: boolean;
  /** 지금 로그인한 이용자가 쓴 것 → 삭제·수정 버튼, 오른쪽 말풍선 */
  mine: boolean;
}

export type ContentState = "visible" | "deleted" | "hidden";

/* ───────── 커뮤니티 ───────── */

/** DB category. 화면 코드 plan/survey ↔ planning/demand_survey 변환은 participant가 한다. */
export type CommunityCategory = "planning" | "demand_survey";

export interface CommunityPostSummaryDto {
  id: Id;
  category: CommunityCategory;
  title: string;
  /** 본문 앞부분 (서버에서 자르거나 전체 본문 — 목록은 2줄로 자른다) */
  excerpt: string;
  author: AuthorDto;
  created_at: IsoTime;
  /** 고친 적 없으면 null ('수정됨' 표시) */
  edited_at: IsoTime | null;
  /** 보이는 댓글 수 (삭제·차단 제외) */
  comment_count: number;
  poll: { open: boolean; total_votes: number } | null;
  data_scope: "real" | "demo";
}

export interface PollOptionDto {
  id: Id;
  label: string;
  sort_order: number;
  /** 공개 집계: 선택지별 응답 수 (0표도 0) */
  votes: number;
}

export interface PollDto {
  id: Id;
  question: string;
  closes_at: IsoTime;
  /** 작성자가 먼저 마감했으면 그 시각 */
  closed_at: IsoTime | null;
  /** 서버 시각 기준 응답 가능 여부 */
  open: boolean;
  total_votes: number;
  options: PollOptionDto[];
  /** 내 응답 (비로그인·미응답 null) */
  my_option_id: Id | null;
  /** 첫 응답 이후 true — 질문·선택지 수정 잠금 (모두 취소해도 유지) */
  locked: boolean;
}

export interface CommentDto {
  id: Id;
  author: AuthorDto;
  /** 삭제·숨김이면 null */
  body: string | null;
  state: ContentState;
  reported_by_me: boolean;
  created_at: IsoTime;
}

export interface CommunityPostDto extends Omit<CommunityPostSummaryDto, "excerpt" | "poll"> {
  body: string;
  poll: PollDto | null;
  /** 오래된 순 */
  comments: CommentDto[];
}

export interface CommunityPostInput {
  category: CommunityCategory;
  /** 1~60자 */
  title: string;
  /** 1~2,000자 */
  body: string;
  /** 투표는 선택, 글당 최대 1개 */
  poll?: {
    /** 1~100자 */
    question: string;
    /** 2~6개, 각 1~40자, 단일 선택 */
    options: string[];
    /** 지금보다 뒤 */
    closes_at: IsoTime;
  };
}

/** 글 수정. poll은 locked=false일 때만 바꿀 수 있다(아니면 POLL_LOCKED). 투표 추가·삭제도 첫 응답 전까지만. */
export type CommunityPostPatch = Partial<Pick<CommunityPostInput, "title" | "body">> & {
  poll?: CommunityPostInput["poll"] | null;
};

/** 작성자 전용 개인별 응답 (닉네임 + 선택만, 연락처·이메일 없음) */
export interface PollResponseDto {
  nickname: string;
  option_id: Id;
  responded_at: IsoTime;
}

export interface MyCommunityActivityDto {
  posts: CommunityPostSummaryDto[];
  comments: { id: Id; post_id: Id; post_title: string; body: string; created_at: IsoTime }[];
}

/* ───────── 번개팟 ───────── */

export interface EventMessageDto {
  id: Id;
  event_id: Id;
  author: AuthorDto;
  /** 삭제·숨김이면 null */
  body: string | null;
  state: ContentState;
  reported_by_me: boolean;
  created_at: IsoTime;
}

/** 기존 ChatAccessDto(open/read_only + reason)와 같은 값을 메시지와 함께 준다 */
export interface EventMessagesDto {
  access: { state: "open" | "read_only"; write_until: IsoTime | null; reason: "scheduled_end_unconfirmed" | "ended" | "canceled" | null };
  /** 오래된 순, ID 중복 없음 */
  messages: EventMessageDto[];
}

/* ───────── 요청하는 함수 ───────── */

export interface P2Operations {
  // 커뮤니티 — 읽기는 비로그인도 가능, 쓰기·투표·댓글은 로그인(가입 완료)만
  listCommunityPosts(query: { category: CommunityCategory; sort: "new" | "poll"; cursor?: string }): Promise<Result<Page<CommunityPostSummaryDto>>>;
  getCommunityPost(postId: Id): Promise<Result<CommunityPostDto>>;
  createCommunityPost(input: CommunityPostInput): Promise<Result<{ id: Id }>>;
  updateCommunityPost(postId: Id, patch: CommunityPostPatch): Promise<Result<{ id: Id }>>;
  /** 작성자만. 댓글도 함께 보이지 않게 */
  deleteCommunityPost(postId: Id): Promise<Result<{ id: Id }>>;
  /** optionId=null이면 취소. 마감 전에만 변경·취소 (POLL_CLOSED) */
  votePoll(pollId: Id, optionId: Id | null): Promise<Result<PollDto>>;
  /** 작성자만, 다시 열 수 없음 */
  closePoll(pollId: Id): Promise<Result<PollDto>>;
  /** 작성자만 (다른 이용자·주최자 모드 전환으로 권한 상승 불가) */
  listPollResponses(pollId: Id): Promise<Result<PollResponseDto[]>>;
  /** 1~300자 */
  addComment(postId: Id, body: string): Promise<Result<CommentDto>>;
  /** 작성자만 → state "deleted" */
  deleteComment(commentId: Id): Promise<Result<{ id: Id }>>;
  /** 마이 > 내 커뮤니티 활동 */
  listMyCommunityActivity(): Promise<Result<MyCommunityActivityDto>>;

  // 번개팟 — 로그인만 읽기·쓰기, 신청 여부와 무관
  /** after를 주면 그 시각 이후 메시지만 (재접속 누락 재조회용) */
  listEventMessages(eventId: Id, query?: { after?: IsoTime; limit?: number }): Promise<Result<EventMessagesDto>>;
  /** 1~500자. 읽기 전용이면 CHAT_READ_ONLY, 도배면 RATE_LIMITED */
  sendEventMessage(eventId: Id, body: string): Promise<Result<EventMessageDto>>;
  /** 작성자만 → state "deleted" */
  deleteEventMessage(messageId: Id): Promise<Result<{ id: Id }>>;

  // 신고·차단 — ReportBody·Block은 contract.ts의 확정 형식
  report(body: ReportBody): Promise<Result<ReportReceipt>>;
  /** 이 글/댓글/메시지의 작성자를 차단 (자기 차단 금지) */
  blockAuthorOf(target: Pick<ReportBody, "target_type" | "target_id">): Promise<Result<Block>>;
  listMyBlocks(): Promise<Result<Block[]>>;
  unblock(blockedUserId: Id): Promise<Result<{ blocked_user_id: Id }>>;

  // 다녀왔어요 (P3) — 실제 종료 처리된 행사만
  listMyAttendances(): Promise<Result<Attendance[]>>;
  setAttendance(eventId: Id, attended: boolean): Promise<Result<{ event_id: Id; attended: boolean }>>;
}

/**
 * 번개팟 실시간 (브라우저 전용 — 지금 src/lib/supabase에는 서버 클라이언트만 있다).
 * 요청: 클라이언트 컴포넌트에서 부를 구독 함수. Realtime 알림이 오면 화면은 listEventMessages(after)로
 * 다시 읽는다(알림 payload에 user_id가 있어도 화면은 쓰지 않음). 권한이 바뀌면 status로 알려 주고 구독을 닫는다.
 * status는 participant `chat/connection.ts`의 연결 상태(연결됨·끊김·재연결)로 옮긴다.
 */
export type SubscribeEventMessages = (
  eventId: Id,
  handlers: {
    onChange: () => void;
    onStatus: (status: "SUBSCRIBED" | "CLOSED" | "CHANNEL_ERROR" | "TIMED_OUT") => void;
  },
) => () => void;
