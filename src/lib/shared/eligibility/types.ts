// F1 판정 모듈 타입 (docs/F1_ELIGIBILITY_SPEC.md 2장).
// DATA_CONTRACT v1.0 확정본과 src/types 생성 타입이 나오면 그 타입으로 바꾸고 이 파일은 재수출만 남긴다.

export type EligibilityResult =
  | "eligible"
  | "needs_verification"
  | "unknown"
  | "ineligible";

export type ApplicationState =
  | "open"
  | "not_open_yet"
  | "deadline_passed"
  | "manually_closed"
  | "full"
  | "not_required"
  | "unknown";

export type ReasonCode =
  | "EVENT_CANCELED"
  | "EVENT_ENDED"
  | "TIME_UNKNOWN"
  | "END_TIME_UNCONFIRMED"
  | "STUDENT_REQUIRED"
  | "VERIFICATION_REQUIRED"
  | "SCHOOL_MISMATCH"
  | "UNIVERSITY_UNCONFIRMED"
  | "ELIGIBILITY_UNKNOWN"
  | "AGE_UNCONFIRMED"
  | "BIRTH_DATE_REQUIRED"
  | "AGE_MISMATCH"
  | "ALCOHOL_AGE_MISMATCH"
  | "APPLICATION_METHOD_UNKNOWN"
  | "APPLICATION_PERIOD_UNKNOWN"
  | "APPLICATION_CLOSED"
  | "DATE_MISMATCH"
  | "OVER_BUDGET"
  | "FEE_UNKNOWN"
  | "CATEGORY_MISMATCH"
  | "REGION_MISMATCH"
  | "REGION_UNKNOWN"
  | "QUERY_MISMATCH";

export type EventStatus = "active" | "changed" | "canceled" | "ended";
export type EndScheduleType = "scheduled" | "undecided" | "ongoing";
export type EligibilityScope =
  | "public"
  | "students_only"
  | "specific_university"
  | "unknown";
export type AgePolicy = "unrestricted" | "restricted" | "unknown";
export type ApplicationMethod = "walk_in" | "advance" | "inquiry" | "unknown";
export type ApplicationChannel = "internal" | "external" | "none" | "unknown";
export type AgeCheck = "none" | "onsite_id_required";

export interface Promotion {
  active: boolean;
  /** 최초 홍보 신청 시각. 재개해도 바뀌지 않는다. */
  promoted_at: string;
  /** 예상 우대 종료 시각 또는 강제 재조회 시각 (필수) */
  active_until: string;
}

/** 공개 DTO에서 판정에 필요한 필드만 (시각은 모두 ISO 8601) */
export interface EligibilityEvent {
  status: EventStatus;
  start_at: string | null;
  end_at: string | null;
  end_schedule_type: EndScheduleType;
  eligibility: EligibilityScope;
  /** 표준 대학 코드 */
  eligible_university: string | null;
  age_policy: AgePolicy;
  alcohol_age_rule_applies: boolean;
  /** 만 나이 */
  organizer_min_age: number | null;
  application_method: ApplicationMethod;
  application_channel: ApplicationChannel;
  application_start_at: string | null;
  /** 배타적 마감 시각 */
  application_deadline: string | null;
  /** 날짜만 있는 마감 — 표시용 */
  application_deadline_is_date_only: boolean;
  /** 시작일 없이 '현재 접수 중'을 주최자가 확인 */
  application_open_confirmed: boolean;
  applications_manually_closed_at: string | null;
  /** null = 제한 없음 */
  capacity_limit: number | null;
  /** 내부 신청 submitted+accepted. 외부·현장은 null */
  current_count: number | null;
  fee: number | null;
  category: string;
  region_code: string | null;
  promotion: Promotion | null;
}

/** 비로그인이면 null */
export interface Viewer {
  student_status: "student" | "non_student" | "unknown";
  student_verified: boolean;
  verified_university: string | null;
  /** 'YYYY-MM-DD'. 서버에서만 넣는다. 응답·공개 DTO에 넣지 않는다. */
  birth_date: string | null;
}

export interface EligibilityOutput {
  result: EligibilityResult;
  reasons: ReasonCode[];
  /** 취소·종료 행사는 null */
  application: ApplicationState | null;
  age_check: AgeCheck;
  /** true = 어떤 목록·지도에도 표시하지 않음 (주류 기준 미충족) */
  hidden: boolean;
}

/** 비어 있는 조건은 검사하지 않는다. */
export interface Preferences {
  /** 'YYYY-MM-DD' KST — 직접 필터에서만 */
  dateFrom?: string;
  dateTo?: string;
  /** 0 = 무료만 */
  maxFee?: number | null;
  categories?: string[];
  /** region_code */
  regions?: string[];
  /** 직접 필터에서만 */
  query?: string;
}

export type PreferenceMatch = "match" | "mismatch" | "unknown";

export interface PreferenceOutput {
  match: PreferenceMatch;
  reasons: ReasonCode[];
}

/** 부분 규칙의 결과. 'pass'는 이 규칙에서 막지 않았다는 뜻이다. */
export type RuleResult = "pass" | "needs_verification" | "unknown" | "ineligible";
