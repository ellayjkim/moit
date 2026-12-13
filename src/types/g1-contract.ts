// Proposed G1 server boundary. Database row types will be generated from the
// reviewed schema after local verification.
export type Id = string;
export type IsoTime = string;
export type LocalDate = string;

export type Category = "one_day_pub" | "university_pub" | "festival" | "performance" |
  "exhibition" | "flea_market" | "other";
export type StudentStatus = "student" | "non_student" | "unknown";
export type EventStatus = "active" | "changed" | "canceled" | "ended";
export type EventReviewStatus = "draft" | "pending" | "approved" | "rejected" | "suspended";
export type EndSchedule = "scheduled" | "undecided" | "ongoing";
export type DataScope = "live" | "demo" | "internal";
export type EligibilityResult = "eligible" | "needs_verification" | "unknown" | "ineligible";
export type ApplicationAvailability = "open" | "not_open_yet" | "deadline_passed" |
  "manually_closed" | "full" | "not_required" | "unknown";
export type ApplicationStatus = "submitted" | "accepted" | "rejected" | "canceled";
export type AgeCheck = "none" | "onsite_id_required";

export type ReasonCode =
  | "EVENT_CANCELED" | "EVENT_ENDED" | "TIME_UNKNOWN" | "END_TIME_UNCONFIRMED"
  | "STUDENT_REQUIRED" | "VERIFICATION_REQUIRED" | "SCHOOL_MISMATCH" | "UNIVERSITY_UNCONFIRMED"
  | "ELIGIBILITY_UNKNOWN" | "AGE_UNCONFIRMED" | "BIRTH_DATE_REQUIRED" | "AGE_MISMATCH"
  | "ALCOHOL_AGE_MISMATCH" | "APPLICATION_METHOD_UNKNOWN" | "APPLICATION_PERIOD_UNKNOWN"
  | "APPLICATION_CLOSED" | "DATE_MISMATCH" | "OVER_BUDGET" | "FEE_UNKNOWN"
  | "CATEGORY_MISMATCH" | "REGION_MISMATCH" | "REGION_UNKNOWN" | "QUERY_MISMATCH";

export type ErrorCode =
  | "VALIDATION_ERROR" | "UNAUTHENTICATED" | "FORBIDDEN" | "INELIGIBLE"
  | "VERIFICATION_REQUIRED" | "NOT_FOUND" | "CONDITION_UNKNOWN"
  | "APPLICATION_CLOSED" | "DUPLICATE_APPLICATION" | "CAPACITY_FULL"
  | "MANUALLY_CLOSED" | "DEADLINE_PASSED" | "NOT_OPEN_YET" | "AGE_NOTICE_REQUIRED"
  | "CHAT_READ_ONLY" | "INTERNAL_ERROR";

export type Result<T, Code extends string = ErrorCode> = { data: T } | { error: { code: Code; message: string } };
export type Page<T> = { items: T[]; next_cursor: string | null };

export interface UniversityRef {
  code: string;
  name: string;
  parent_code: string | null;
}
export interface VerifiedAffiliation {
  university_code: string;
  campus_code: string | null;
}
export interface EventQuery {
  date_from?: LocalDate;
  date_to?: LocalDate;
  category?: Category;
  regions?: string[];
  q?: string;
  bounds?: { west: number; south: number; east: number; north: number };
  cursor?: string;
}
export interface ServerEventDecision {
  eligibility_result: EligibilityResult;
  eligibility_reasons: ReasonCode[];
  application: ApplicationAvailability | null;
  availability: "available" | "unavailable";
  age_check: AgeCheck;
}
export interface PublicEventDto extends ServerEventDecision {
  id: Id;
  title: string;
  category: Category;
  description: string | null;
  university: string | null;
  organizer_name: string;
  poster_url: string | null;
  start_at: IsoTime | null;
  end_at: IsoTime | null;
  ended_at?: IsoTime | null;
  end_schedule_type: EndSchedule;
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
  status: EventStatus;
  updated_at: IsoTime;
  data_scope: Exclude<DataScope, "internal">;
  promotion: { active: true; promoted_at: IsoTime; active_until: IsoTime } | null;
}
export interface ApplicationDto {
  id: Id;
  event_id: Id;
  status: ApplicationStatus;
  created_at: IsoTime;
  updated_at: IsoTime;
  age_check_requirement: AgeCheck;
}
export interface ApplicationRecordDto extends ApplicationDto {
  event: {
    id: Id;
    title: string;
    start_at: IsoTime | null;
    status: EventStatus;
    visibility: "published" | "under_review" | "unavailable";
  };
}
export interface OrganizerApplicantDto {
  id: Id; // Application ID for management actions
  nickname: string;
  created_at: IsoTime;
  status: ApplicationStatus;
  age_check_requirement: AgeCheck;
}
export interface MyProfileDto {
  id: Id;
  nickname: string;
  university: string | null;
  student_status: StudentStatus;
  student_verified: boolean;
  verified_university: string | null;
  verified_affiliation: VerifiedAffiliation | null;
  interests: Category[];
  preferred_regions: string[];
  preferred_max_fee: number | null;
}
export type MyProfilePatch = Partial<Pick<MyProfileDto, "nickname" | "university" |
  "student_status" | "interests" | "preferred_regions" | "preferred_max_fee">>;
export interface ChatAccessDto {
  state: "open" | "read_only";
  write_until: IsoTime | null;
  reason: "scheduled_end_unconfirmed" | "ended" | "canceled" | null;
}
export interface G1Operations {
  listPublicEvents(query: EventQuery): Promise<Result<Page<PublicEventDto>>>;
  getPublicEvent(id: Id): Promise<Result<PublicEventDto>>;
  getSession(): Promise<Result<{ user_id: Id; profile_complete: boolean } | null>>;
  getMyProfile(): Promise<Result<MyProfileDto>>;
  updateMyProfile(patch: MyProfilePatch): Promise<Result<MyProfileDto>>;
  completeProfile(input: { nickname: string; birth_date: LocalDate }): Promise<Result<MyProfileDto>>;
  getMyBirthDate(): Promise<Result<{ birth_date: LocalDate | null }>>;
  correctMyBirthDate(birth_date: LocalDate): Promise<Result<{ updated_at: IsoTime }>>;
  submitApplication(eventId: Id, input: { age_notice_acknowledged: boolean }): Promise<Result<ApplicationDto>>;
  listMyApplications(cursor?: string): Promise<Result<Page<ApplicationRecordDto>>>;
  cancelApplication(applicationId: Id): Promise<Result<ApplicationDto>>;
  listOrganizerApplicants(eventId: Id, cursor?: string): Promise<Result<Page<OrganizerApplicantDto>>>;
  getChatAccess(eventId: Id): Promise<Result<ChatAccessDto>>;
}
