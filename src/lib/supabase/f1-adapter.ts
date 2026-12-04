import { evaluateEligibility, type EligibilityEvent, type Viewer } from "@/lib/shared/eligibility";
import type { Database } from "@/types/database";
import type { ErrorCode, MyProfileDto, ServerEventDecision, UniversityRef } from "@/types/g1-contract";
import type { EventCandidate } from "./g1";

export type LatestEvent = EligibilityEvent & {
  data_scope: Database["public"]["Enums"]["data_scope"];
  review_status: Database["public"]["Enums"]["event_review_status"];
  published_at: string | null;
};

export function evaluateServerEvent(
  event: LatestEvent,
  profile: Pick<MyProfileDto, "student_status" | "student_verified" | "verified_affiliation"> | null,
  birthDate: string | null,
  universities: UniversityRef[],
  now: number,
): ServerEventDecision | null {
  if (event.data_scope !== "live" || event.review_status !== "approved" || !event.published_at) return null;

  const affiliation = profile?.verified_affiliation;
  const viewer: Viewer | null = profile ? {
    student_status: profile.student_status,
    student_verified: profile.student_verified,
    verified_university: affiliation?.campus_code ?? affiliation?.university_code ?? null,
    birth_date: birthDate,
  } : null;
  const parents = new Map(universities.map(({ code, parent_code }) => [code, parent_code]));
  const result = evaluateEligibility(event, viewer, now, {
    universityParentOf: (code) => parents.get(code) ?? null,
  });
  if (result.hidden || (event.alcohol_age_rule_applies && event.age_policy !== "restricted")) return null;

  return {
    eligibility_result: result.result,
    eligibility_reasons: result.reasons,
    application: result.application,
    availability: result.application === null ? "unavailable" : "available",
    age_check: result.age_check,
  };
}

export function buildPublicEvent(
  candidate: EventCandidate,
  decision: ServerEventDecision | null,
) {
  return decision && { ...candidate, ...decision };
}

export function checkSubmission(
  event: LatestEvent,
  decision: ServerEventDecision | null,
  acknowledged: boolean,
): ErrorCode | null {
  if (!decision) return "NOT_FOUND";
  if (decision.availability === "unavailable") return "APPLICATION_CLOSED";
  if (event.application_method !== "advance" || event.application_channel !== "internal") {
    return "CONDITION_UNKNOWN";
  }
  if (decision.application === "deadline_passed") return "DEADLINE_PASSED";
  if (decision.eligibility_result === "ineligible") return "INELIGIBLE";
  if (decision.eligibility_result === "needs_verification") return "VERIFICATION_REQUIRED";
  if (decision.application === "full") return "CAPACITY_FULL";
  if (decision.application === "not_open_yet") return "NOT_OPEN_YET";
  if (decision.application === "manually_closed") return "MANUALLY_CLOSED";
  if (decision.eligibility_result !== "eligible" || decision.application !== "open") {
    return "CONDITION_UNKNOWN";
  }
  return decision.age_check === "onsite_id_required" && !acknowledged ? "AGE_NOTICE_REQUIRED" : null;
}
