import { normalizeNickname } from "./nickname";
import { connection } from "next/server";
import type {
  ApplicationDto, ApplicationRecordDto, ChatAccessDto, ErrorCode, EventQuery, EventReviewStatus, EventStatus,
  Id, MyProfileDto, MyProfilePatch, Page, PublicEventDto, Result, UniversityRef, OrganizerApplicantDto,
} from "@/types/g1-contract";
import { createG1Client } from "./server";
import { signApprovedPoster } from "./posters";

export type EventCandidate = Omit<PublicEventDto,
  "eligibility_result" | "eligibility_reasons" | "application" | "availability" | "age_check">;
export type EventDraftPatch = Partial<Pick<EventCandidate,
  "title" | "category" | "description" | "university" | "organizer_name" | "start_at" | "end_at" |
  "end_schedule_type" | "venue" | "address" | "latitude" | "longitude" | "region_code" | "fee" |
  "eligibility" | "eligible_university" | "eligibility_note" | "age_policy" | "age_note" |
  "alcohol_age_rule_applies" | "organizer_min_age" | "application_method" | "application_channel" |
  "application_start_at" | "application_deadline" | "application_deadline_is_date_only" |
  "capacity_limit" | "application_url" | "sns_url" | "source_url">> & {
    application_open_confirmed?: boolean;
    source_note?: string | null;
  };

const errors = {
  VALIDATION_ERROR: [400, "입력값을 확인해 주세요."],
  UNAUTHENTICATED: [401, "로그인이 필요해요."],
  FORBIDDEN: [403, "이 작업을 수행할 권한이 없어요."],
  NOT_FOUND: [404, "정보를 찾을 수 없어요."],
  INELIGIBLE: [403, "행사 참여 조건을 확인해 주세요."],
  VERIFICATION_REQUIRED: [403, "대학생 인증이 필요해요."],
  CONDITION_UNKNOWN: [409, "현재 상태를 확인한 뒤 다시 시도해 주세요."],
  APPLICATION_CLOSED: [409, "신청이 마감됐어요."],
  DUPLICATE_APPLICATION: [409, "이미 신청했어요."],
  CAPACITY_FULL: [409, "정원이 마감됐어요."],
  MANUALLY_CLOSED: [409, "주최자가 신청을 마감했어요."],
  DEADLINE_PASSED: [409, "신청 기간이 지났어요."],
  NOT_OPEN_YET: [409, "아직 신청이 시작되지 않았어요."],
  AGE_NOTICE_REQUIRED: [409, "현장 확인 안내에 동의해 주세요."],
  CHAT_READ_ONLY: [409, "이 대화방은 읽기 전용이에요."],
  INTERNAL_ERROR: [500, "요청을 처리하지 못했어요."],
} as const satisfies Record<ErrorCode, readonly [number, string]>;

export function failed(code: ErrorCode): Result<never> {
  return { error: { code, message: errors[code][1] } };
}

export function g1Response<T>(result: Result<T>): Response {
  return Response.json(result, {
    status: "error" in result ? errors[result.error.code][0] : 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function call<T, AdditionalCode extends string = never>(
  name: string, args?: Record<string, unknown>, writeCookies = false,
  additionalErrors?: Record<AdditionalCode, string>,
): Promise<Result<T, ErrorCode | AdditionalCode>> {
  try {
    const client = await createG1Client(writeCookies);
    const { data, error } = await client.rpc(name, args);
    if (!error) return { data: data as T };
    if (/^PT[45][0-9]{2}$/.test(error.code) && Object.hasOwn(errors, error.message)) {
      return failed(error.message as ErrorCode);
    }
    if (/^PT[45][0-9]{2}$/.test(error.code) && additionalErrors && Object.hasOwn(additionalErrors, error.message)) {
      const code = error.message as AdditionalCode;
      return { error: { code, message: additionalErrors[code] } };
    }
    if (error.code === "42501") {
      const { data, error: authError } = await client.auth.getUser();
      if (authError && authError.name !== "AuthSessionMissingError" && authError.status !== 401) {
        return failed("INTERNAL_ERROR");
      }
      return failed(data.user ? "FORBIDDEN" : "UNAUTHENTICATED");
    }
    if (/^(22|23)/.test(error.code)) return failed("VALIDATION_ERROR");
    return failed("INTERNAL_ERROR");
  } catch {
    return failed("INTERNAL_ERROR");
  }
}

export async function getSession(writeCookies = false): Promise<Result<{ user_id: Id; profile_complete: boolean } | null>> {
  try {
    const client = await createG1Client(writeCookies);
    const { data, error } = await client.auth.getUser();
    if (error?.name === "AuthSessionMissingError" || error?.status === 401) return { data: null };
    if (error) return failed("INTERNAL_ERROR");
    if (!data.user) return { data: null };
    const { data: dob, error: profileError } = await client.rpc("g1_get_birth_date");
    if (profileError) return failed("INTERNAL_ERROR");
    return { data: { user_id: data.user.id, profile_complete: Boolean(dob?.birth_date) } };
  } catch {
    return failed("INTERNAL_ERROR");
  }
}

type Profile = MyProfileDto;
type EventSummary = { id: Id; title: string; start_at: string | null; status: EventStatus };

export const getMyProfile = (writeCookies = false) =>
  call<Profile | null>("g1_get_profile", undefined, writeCookies);
export async function completeProfile(nickname: string, birthDate: string, writeCookies = false): Promise<Result<Profile>> {
  const normalized = normalizeNickname(nickname);
  if (!normalized) return failed("VALIDATION_ERROR");
  return call<Profile>("g1_complete_profile", { nickname: normalized, birth_date: birthDate }, writeCookies);
}

export async function updateMyProfile(patch: MyProfilePatch, writeCookies = false): Promise<Result<Profile>> {
  if (Object.hasOwn(patch, "nickname")) {
    const nickname = normalizeNickname(patch.nickname);
    if (!nickname) {
      const profile = await getMyProfile(writeCookies);
      if ("error" in profile) return profile;
      if (!profile.data || typeof patch.nickname !== "string" || patch.nickname.trim() !== profile.data.nickname) {
        return failed("VALIDATION_ERROR");
      }
      // Legacy nickname kept verbatim while saving other profile fields.
      patch = { ...patch };
      delete patch.nickname;
    } else {
      patch = { ...patch, nickname };
    }
  }
  return call<Profile>("g1_update_profile", { patch }, writeCookies);
}
export const getMyBirthDate = (writeCookies = false) =>
  call<{ birth_date: string | null }>("g1_get_birth_date", undefined, writeCookies);
export const correctMyBirthDate = (date: string, writeCookies = false) =>
  call<{ updated_at: string }>("g1_correct_birth_date", { new_date: date }, writeCookies);
export const listFavorites = (writeCookies = false) =>
  call<{ event_id: Id; created_at: string; event: EventSummary }[]>("g1_list_favorites", undefined, writeCookies);
export const setFavorite = (eventId: Id, saved: boolean, writeCookies = false) =>
  call<{ event_id: Id; saved: boolean }>("g1_set_favorite", { event_id: eventId, saved }, writeCookies);
export const listMyApplications = (writeCookies = false) =>
  call<ApplicationRecordDto[]>("g1_list_applications", undefined, writeCookies);
export const listOrganizerApplicants = (eventId: Id, writeCookies = false) =>
  call<OrganizerApplicantDto[]>("g1_list_organizer_applicants", { event_id: eventId }, writeCookies);
export const getPaymentDetails = (eventId: Id, writeCookies = false) =>
  call<{ payment_instructions: string }>("g1_get_payment_details", { event_id: eventId }, writeCookies);
export const getChatAccess = (eventId: Id, writeCookies = false) =>
  call<ChatAccessDto>("g1_chat_access", { event_id: eventId }, writeCookies);
export const listEventCandidates = (query: EventQuery) =>
  call<Page<EventCandidate>>("g1_list_event_candidates", {
    date_from: query.date_from, date_to: query.date_to, category: query.category,
    regions: query.regions, q: query.q, after_id: query.cursor,
    bounds: query.bounds && [query.bounds.west, query.bounds.south, query.bounds.east, query.bounds.north],
  });
export async function getEventCandidate(eventId: Id): Promise<Result<EventCandidate>> {
  const result = await call<EventCandidate>("g1_get_event_candidate", { event_id: eventId });
  if ("error" in result) return result;
  return { data: { ...result.data, poster_url: await signApprovedPoster(eventId) } };
}
export const getCatalog = () => call<{
  universities: UniversityRef[];
  regions: { code: string; name: string; group_code: string }[];
}>("g1_catalog");
export const saveEventDraft = (eventId: Id | null, patch: EventDraftPatch, writeCookies = false) =>
  call<Id>("g1_save_event_draft", { event_id: eventId, patch }, writeCookies);
export const transitionEvent = (eventId: Id,
  action: "submit_review" | "approve" | "reject" | "suspend" | "publish" | "unpublish" | "cancel" | "end",
  reason?: string, writeCookies = false) =>
  call<{ id: Id; review_status: EventReviewStatus; published_at: string | null; status: EventStatus; ended_at: string | null }>(
    "g1_transition_event", { event_id: eventId, action, reason }, writeCookies,
  );

export const manageApplication = (applicationId: Id, action: "accept" | "reject" | "cancel", writeCookies = false) =>
  call<ApplicationDto>("g1_manage_application", { application_id: applicationId, action }, writeCookies);
export const setApplicationClosure = (eventId: Id, closed: boolean, writeCookies = false) =>
  call<{ id: Id; applications_manually_closed_at: string | null }>(
    "g1_set_application_closure", { event_id: eventId, closed }, writeCookies);

export type OrganizerEvent = EventDraftPatch & {
  id: Id;
  title: string;
  category: EventCandidate["category"];
  organizer_name: string;
  end_schedule_type: EventCandidate["end_schedule_type"];
  start_at: string | null;
  end_at: string | null;
  status: EventStatus;
  review_status: EventReviewStatus;
  review_note: string | null;
  published_at: string | null;
  capacity_limit: number | null;
  current_count: number | null;
  applications_manually_closed_at: string | null;
  has_poster: boolean;
};
export const listOrganizerEvents = (eventId?: Id) =>
  call<OrganizerEvent[]>("g1_organizer_events", eventId ? { event_id: eventId } : undefined);
export const listAdminReviewQueue = () => call<OrganizerEvent[]>("g1_admin_review_queue");

export async function loadOrganizerOverview() {
  await connection();
  return { at: Date.now(), result: await listOrganizerEvents() };
}

export const getPendingReviewPoster = (eventId: Id, writeCookies = false) =>
  call<{ path: string | null; version: string; actor_id: Id; approved: boolean }>(
    "g1_review_poster", { event_id: eventId }, writeCookies,
  );
