// 운영 API 연동 계약(PARTICIPANT_API_CONTRACT, Codex 2026-12-03)의 응답·요청 형식.
// Codex가 src/types에 같은 타입을 올리면 이 파일은 그 타입 재수출로 바꾼다(필드명은 계약과 똑같이 쓴다).
// 경로는 모두 /api/shared 아래, 결과는 Result<T>. 오류는 메시지가 아니라 code로 분기한다.

import type { ApplicationState, EligibilityResult, ReasonCode } from "@/lib/shared/eligibility/types";

export type Id = string;
export type IsoTime = string;
/** YYYY-MM-DD, KST 달력일 */
export type LocalDate = string;

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "INELIGIBLE"
  | "VERIFICATION_REQUIRED"
  | "NOT_FOUND"
  | "CONDITION_UNKNOWN"
  | "APPLICATION_CLOSED"
  | "DUPLICATE_APPLICATION"
  | "CAPACITY_FULL"
  | "MANUALLY_CLOSED"
  | "DEADLINE_PASSED"
  | "NOT_OPEN_YET"
  | "AGE_NOTICE_REQUIRED"
  | "CHAT_READ_ONLY"
  | "INTERNAL_ERROR";

export type Result<T> = { data: T } | { error: { code: ErrorCode; message: string } };
export type Page<T> = { items: T[]; next_cursor: string | null };

export type ApiCategory = "one_day_pub" | "university_pub" | "festival" | "performance" | "exhibition" | "flea_market" | "other";
export type ApiEventStatus = "active" | "changed" | "canceled" | "ended";
export type ApiApplicationStatus = "submitted" | "accepted" | "rejected" | "canceled";
export type ApiAgeCheck = "none" | "onsite_id_required";

export type Session = { user_id: Id; profile_complete: boolean };

export type ApiPreferences = {
  interests: ApiCategory[];
  preferred_regions: string[];
  preferred_max_fee: number | null;
};

export type MyProfile = ApiPreferences & {
  id: Id;
  nickname: string;
  university: string | null;
  student_status: "student" | "non_student" | "unknown";
  student_verified: boolean;
  verified_university: string | null;
  verified_affiliation: { university_code: string; campus_code: string | null } | null;
};

export type ProfilePatch = Partial<ApiPreferences & Pick<MyProfile, "nickname" | "university" | "student_status">>;

export type Summary = { id: Id; title: string; start_at: IsoTime | null; status: ApiEventStatus };
export type Favorite = { event_id: Id; created_at: IsoTime; event: Summary };

export type Application = {
  id: Id;
  event_id: Id;
  status: ApiApplicationStatus;
  created_at: IsoTime;
  updated_at: IsoTime;
  age_check_requirement: ApiAgeCheck;
};

export type ApplicationRecord = Application & {
  event: Summary & { visibility: "published" | "under_review" | "unavailable" };
};

export type ChatAccess = {
  state: "open" | "read_only";
  write_until: IsoTime | null;
  reason: "scheduled_end_unconfirmed" | "ended" | "canceled" | null;
};

export type EventCandidate = Summary & {
  category: ApiCategory;
  description: string | null;
  university: string | null;
  organizer_name: string;
  poster_url: string | null;
  end_at: IsoTime | null;
  end_schedule_type: "scheduled" | "undecided" | "ongoing";
  venue: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  region_code: string | null;
  fee: number | null;
  eligibility: "public" | "students_only" | "specific_university" | "unknown";
  eligible_university: string | null;
  eligibility_note: string | null;
  age_policy: "unrestricted" | "restricted" | "unknown";
  age_note: string | null;
  alcohol_age_rule_applies: boolean;
  organizer_min_age: number | null;
  application_start_at: IsoTime | null;
  application_deadline: IsoTime | null;
  application_deadline_is_date_only: boolean;
  application_method: "walk_in" | "advance" | "inquiry" | "unknown";
  application_channel: "internal" | "external" | "none" | "unknown";
  application_url: string | null;
  sns_url: string | null;
  source_url: string | null;
  capacity_limit: number | null;
  current_count: number | null;
  remaining_count: number | null;
  updated_at: IsoTime;
  data_scope: "live" | "demo";
  promotion: { active: true; promoted_at: IsoTime; active_until: IsoTime } | null;
};

/**
 * 최종 공개 행사 DTO (GET /api/shared/events, /events/:id). 계약 'F1·F4 전환'·'#34 연동 메모' 기준.
 * 서버가 승인·공개·live와 주류 연령 미달 제외를 먼저 적용하고, 세션 이용자 기준 F1 결과를 붙인다.
 * 확인 필요(Codex): application은 '내 신청', availability는 '접수 상태'로 읽었다. 이유 코드는 F1 ReasonCode와 같다고 본다.
 */
export type PublicEvent = EventCandidate & {
  ended_at: IsoTime | null;
  eligibility_result: EligibilityResult;
  eligibility_reasons: ReasonCode[];
  application: Application | null;
  availability: ApplicationState | null;
  age_check: ApiAgeCheck;
};

/** GET /api/shared/ads — 활성 광고(starts_at <= now < ends_at). image_url은 단기 서명 URL이라 저장하지 않는다 */
export type AdSummary = { id: Id; title: string; image_url: string; target_url: string; ends_at: IsoTime };

/** 후속 구현 계약 (확정 정책) */
export type SubmitApplication = { event_id: Id; age_notice_acknowledged: boolean };
export type ReportBody = {
  target_type: "community_post" | "community_comment" | "event_message";
  target_id: Id;
  reason: "spam" | "abuse" | "privacy" | "sexual" | "scam" | "other";
  /** 최대 500자 */
  detail?: string;
};
export type ReportReceipt = { id: Id; status: "pending"; created_at: IsoTime };
export type Block = { blocked_user_id: Id; nickname: string; created_at: IsoTime };
export type Attendance = { event_id: Id; created_at: IsoTime };
