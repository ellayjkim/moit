import { describe, expect, it } from "vitest";
import { BASE_EVENT, NOW } from "@/lib/shared/eligibility/test-fixtures";
import type { MyProfileDto } from "@/types/g1-contract";
import { checkSubmission, evaluateServerEvent } from "./f1-adapter";

const event = { ...BASE_EVENT, data_scope: "live", review_status: "approved",
  published_at: BASE_EVENT.application_start_at } as const;
const profile: MyProfileDto = {
  id: "fixture", nickname: "fixture", university: null, student_status: "student",
  student_verified: true, verified_university: "yonsei_seoul",
  verified_affiliation: { university_code: "yonsei", campus_code: "yonsei_seoul" },
  interests: [], preferred_regions: [], preferred_max_fee: null,
};
const universities = [
  { code: "yonsei", name: "연세대", parent_code: null },
  { code: "yonsei_seoul", name: "서울", parent_code: "yonsei" },
  { code: "yonsei_mirae", name: "미래", parent_code: "yonsei" },
];

describe("G1 server F1 preparation", () => {
  it("does not return unpublished, internal, or legally hidden events", () => {
    const hidden = [
      { ...event, published_at: null },
      { ...event, data_scope: "internal" as const },
      { ...event, age_policy: "restricted" as const, alcohol_age_rule_applies: true },
    ];
    for (const candidate of hidden) {
      expect(evaluateServerEvent(candidate, profile, "2010-01-01", universities, NOW)).toBeNull();
    }
  });

  it("uses the verified campus and its parent", () => {
    const school = { ...event, eligibility: "specific_university" as const, eligible_university: "yonsei" };
    expect(evaluateServerEvent(school, profile, null, universities, NOW)?.eligibility_result).toBe("eligible");
    expect(evaluateServerEvent({ ...school, eligible_university: "yonsei_mirae" },
      profile, null, universities, NOW)?.eligibility_result).toBe("ineligible");
  });

  it("requires age acknowledgment and blocks a full event and advance without channel", () => {
    const restricted = { ...event, age_policy: "restricted" as const, organizer_min_age: 20 };
    const decision = evaluateServerEvent(restricted, profile, "2000-01-01", universities, NOW);
    expect(checkSubmission(restricted, decision, false)).toBe("AGE_NOTICE_REQUIRED");
    expect(checkSubmission(restricted, decision, true)).toBeNull();
    const full = { ...event, capacity_limit: 1, current_count: 1 };
    expect(checkSubmission(full, evaluateServerEvent(full, profile, null, universities, NOW), false))
      .toBe("CAPACITY_FULL");
    const invalid = { ...event, application_channel: "none" as const };
    expect(checkSubmission(invalid, evaluateServerEvent(invalid, profile, null, universities, NOW), false))
      .toBe("CONDITION_UNKNOWN");
  });
});
