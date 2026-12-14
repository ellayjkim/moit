import "server-only";
import type { Id } from "@/types/g1-contract";
import type {
  AdminReportDto, AttendanceDto, BlockDto, CommentDto, CommunityPostDto, CommunityPostInput,
  CommunityPostPatch, CommunityPostSummaryDto, CommunityQuery, EventMessageDto, EventMessagesDto,
  MyCommunityActivityDto, P2ErrorCode, P2Page, P2Query, P2Result, PollDto, PollResponseDto, ReportInput, ReportReceipt, ReportTarget,
} from "@/types/p2-contract";
import { call } from "./g1";

const messages = {
  POLL_CLOSED: "투표가 마감됐어요.",
  POLL_LOCKED: "응답이 있는 투표의 질문과 선택지는 바꿀 수 없어요.",
  RATE_LIMITED: "잠시 후 다시 시도해 주세요.",
} satisfies Record<P2ErrorCode, string>;

const p2 = <T>(operation: string, input: Record<string, unknown> = {}, writeCookies = false): Promise<P2Result<T>> =>
  call<T, P2ErrorCode>("p2_api", { operation, input }, writeCookies, messages);

export const listCommunityPosts = (query: CommunityQuery) => p2<P2Page<CommunityPostSummaryDto>>("posts", { ...query });
export const getCommunityPost = (id: Id) => p2<CommunityPostDto>("post", { id });
export const listCommunityComments = (id: Id, query?: P2Query) => p2<P2Page<CommentDto>>("comments", { ...query, id });
export const createCommunityPost = (input: CommunityPostInput) => p2<{ id: Id }>("create_post", { ...input }, true);
export const updateCommunityPost = (id: Id, patch: CommunityPostPatch) => p2<{ id: Id }>("update_post", { ...patch, id }, true);
export const deleteCommunityPost = (id: Id) => p2<{ id: Id }>("delete_post", { id }, true);
export const addComment = (id: Id, body: string) => p2<CommentDto>("add_comment", { id, body }, true);
export const updateComment = (id: Id, body: string) => p2<CommentDto>("update_comment", { id, body }, true);
export const deleteComment = (id: Id) => p2<{ id: Id }>("delete_comment", { id }, true);
export const votePoll = (id: Id, optionId: Id | null) => p2<PollDto>("poll_vote", { id, option_id: optionId }, true);
export const closePoll = (id: Id) => p2<PollDto>("poll_close", { id }, true);
export const listPollResponses = (id: Id) => p2<PollResponseDto[]>("poll_responses", { id });
export const listMyCommunityActivity = () => call<MyCommunityActivityDto>("p2_my_community_activity");
export const listEventMessages = (id: Id, query?: P2Query) => p2<EventMessagesDto>("messages", { ...query, id });
export const sendEventMessage = (id: Id, body: string) => p2<EventMessageDto>("send_message", { id, body }, true);
export const deleteEventMessage = (id: Id) => p2<{ id: Id }>("delete_message", { id }, true);
export const report = ({ target_id, ...input }: ReportInput) => p2<ReportReceipt>("report", { ...input, id: target_id }, true);
export const blockAuthorOf = ({ target_id, ...input }: ReportTarget) => p2<BlockDto>("block_author", { ...input, id: target_id }, true);
export const listMyBlocks = () => p2<BlockDto[]>("blocks");
export const unblock = (id: Id) => p2<{ blocked_user_id: Id }>("unblock", { id }, true);
export const listAdminReports = (limit?: number) => p2<AdminReportDto[]>("admin_reports", { limit });
export const listMyAttendances = () => p2<AttendanceDto[]>("attendances");
export const setAttendance = (id: Id, attended: boolean) => p2<{ event_id: Id; attended: boolean }>("set_attendance", { id, attended }, true);
