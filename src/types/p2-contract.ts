import type { ChatAccessDto, ErrorCode, Id, IsoTime, Result } from "./g1-contract";

export const p2ErrorStatus = { POLL_CLOSED: 409, POLL_LOCKED: 409, RATE_LIMITED: 429 } as const;
export type P2ErrorCode = keyof typeof p2ErrorStatus;
export type P2Result<T> = Result<T, ErrorCode | P2ErrorCode>;

export type P2Cursor = { created_at: IsoTime; id: Id };
export type P2Page<T> = { items: T[]; next_cursor: P2Cursor | null };
export type P2Query = { cursor?: P2Cursor; limit?: number };
export type AuthorDto = { nickname: string; verified_student: boolean; mine: boolean };
export type ContentState = "visible" | "deleted" | "hidden";
export type CommunityCategory = "planning" | "demand_survey";
export type CommunityQuery = P2Query & { category: CommunityCategory; sort: "new" | "poll" };

export interface CommunityPostSummaryDto {
  id: Id;
  category: CommunityCategory;
  title: string;
  excerpt: string;
  author: AuthorDto;
  created_at: IsoTime;
  edited_at: IsoTime | null;
  comment_count: number;
  poll: { open: boolean; total_votes: number } | null;
  data_scope: "live";
}
export interface PollDto {
  id: Id;
  question: string;
  closes_at: IsoTime;
  closed_at: IsoTime | null;
  open: boolean;
  total_votes: number;
  options: { id: Id; label: string; sort_order: number; votes: number }[];
  my_option_id: Id | null;
  locked: boolean;
}
export interface CommunityPostDto extends Omit<CommunityPostSummaryDto, "excerpt" | "poll"> {
  body: string;
  poll: PollDto | null;
}
interface ContentDto {
  id: Id;
  author: AuthorDto;
  body: string | null;
  state: ContentState;
  reported_by_me: boolean;
  created_at: IsoTime;
}
export interface CommentDto extends ContentDto { edited_at: IsoTime | null }
export interface EventMessageDto extends ContentDto { event_id: Id }
export type PollInput = { question: string; options: string[]; closes_at: IsoTime };
export type CommunityPostInput = { category: CommunityCategory; title: string; body: string; poll?: PollInput };
export type CommunityPostPatch = { title?: string; body?: string; poll?: PollInput | null };
export type PollResponseDto = { nickname: string; option_id: Id; responded_at: IsoTime };
export interface VotedPostDto extends Pick<CommunityPostSummaryDto, "id" | "title" | "category" | "created_at"> {
  poll: { open: boolean; total_votes: number; my_option_id: Id };
}
export interface MyCommunityActivityDto {
  voted_posts: VotedPostDto[];
  posts: CommunityPostSummaryDto[];
  comments: { id: Id; post_id: Id; post_title: string; body: string; created_at: IsoTime }[];
}
export interface EventMessagesDto {
  access: ChatAccessDto;
  messages: EventMessageDto[];
  resume_cursor: P2Cursor | null;
  has_more: boolean;
}
export type ReportTarget = { target_type: "community_post" | "community_comment" | "event_message"; target_id: Id };
export type ReportInput = ReportTarget & { reason: "spam" | "abuse" | "privacy" | "sexual" | "scam" | "other"; detail?: string };
export type ReportReceipt = { id: Id; status: "pending"; created_at: IsoTime };
export type AdminReportDto = Omit<ReportReceipt, "status"> & ReportTarget & {
  reporter_id: Id;
  reason: ReportInput["reason"];
  detail: string | null;
  evidence: { body: string; title?: string; post_id?: Id; event_id?: Id };
  status: "pending" | "resolved" | "dismissed";
};
export type BlockDto = { blocked_user_id: Id; nickname: string; created_at: IsoTime };
export type AttendanceDto = { event_id: Id; created_at: IsoTime };

export type SubscribeEventMessages = (eventId: Id, handlers: {
  onChange: () => void;
  onStatus: (status: "SUBSCRIBED" | "CLOSED" | "CHANNEL_ERROR" | "TIMED_OUT" | "ACCESS_REVOKED") => void;
}) => () => void;
