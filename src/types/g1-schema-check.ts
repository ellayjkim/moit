import type { Database } from "./database";
import type {
  AgeCheck, ApplicationStatus, Category, DataScope, EndSchedule, EventReviewStatus,
  EventStatus, PublicEventDto, StudentStatus,
} from "./g1-contract";

type Enums = Database["public"]["Enums"];
type Events = Database["public"]["Tables"]["events"]["Row"];
type Equal<A, B> = [A, B] extends [B, A] ? true : false;
type Verify<T extends true> = T;

// Compilation fails if the local migrations and the hand-written contracts drift.
export type G1SchemaChecks = [
  Verify<Equal<Category, Enums["event_category"]>>,
  Verify<Equal<StudentStatus, Enums["student_status"]>>,
  Verify<Equal<DataScope, Enums["data_scope"]>>,
  Verify<Equal<EndSchedule, Enums["end_schedule_type"]>>,
  Verify<Equal<EventStatus, Enums["event_status"]>>,
  Verify<Equal<EventReviewStatus, Enums["event_review_status"]>>,
  Verify<Equal<ApplicationStatus, Enums["application_status"]>>,
  Verify<Equal<AgeCheck, Enums["age_check_requirement"]>>,
  Verify<Equal<Events["application_deadline_is_date_only"], PublicEventDto["application_deadline_is_date_only"]>>,
  Verify<Equal<Events["capacity_limit"], PublicEventDto["capacity_limit"]>>,
];
