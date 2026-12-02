import { getApplicationAvailability } from "@/lib/shared/event-state/application";
import { getEventTimingState } from "@/lib/shared/event-state/timing";
import { evaluateAgeRequirement } from "./age";
import type {
  EligibilityEvent,
  EligibilityOutput,
  EligibilityResult,
  ReasonCode,
  RuleResult,
  Viewer,
} from "./types";

/** 표준 대학 코드 '기타'. 비교할 때 코드 없음과 같이 처리한다. */
export const OTHER_UNIVERSITY_CODE = "other";

/**
 * 대학·캠퍼스 상하위 관계 (DATA_CONTRACT v1.0: universities 참조 테이블).
 * 캠퍼스 코드면 상위 대학 코드를, 대학 코드(또는 모르는 코드)면 null을 돌려준다.
 * F1은 DB에 직접 접근하지 않으므로 호출하는 쪽(서버)이 카탈로그로 만들어 넘긴다.
 */
export type UniversityParentOf = (code: string) => string | null;

export interface EvaluateOptions {
  universityParentOf?: UniversityParentOf;
}

const NO_CAMPUSES: UniversityParentOf = () => null;

/**
 * 참여 가능 판정 (F1 3장).
 * 모든 규칙을 끝까지 검사해 이유를 모은다. reasons는 3-1 → 3-4 순서.
 * 우선순위: ineligible > unknown > needs_verification > eligible
 *
 * 서버(목록·상세 API, F4 신청)에서 세션 이용자 정보로 실행한다. 생년월일은 결과에 담지 않는다.
 */
export function evaluateEligibility(
  event: EligibilityEvent,
  viewer: Viewer | null,
  now: number,
  options: EvaluateOptions = {},
): EligibilityOutput {
  const results: RuleResult[] = [];
  const reasons: ReasonCode[] = [];
  const add = (result: RuleResult, codes: ReasonCode[]) => {
    results.push(result);
    for (const code of codes) if (!reasons.includes(code)) reasons.push(code);
  };

  // 3-1. 행사 상태·시간
  const timing = getEventTimingState(event, now);
  add(timing.result, timing.reason ? [timing.reason] : []);

  // 3-2. 참여 대상
  const audience = evaluateAudience(event, viewer, options.universityParentOf ?? NO_CAMPUSES);
  add(audience.result, audience.reason ? [audience.reason] : []);

  // 3-3. 연령
  const age = evaluateAgeRequirement(event, viewer, now);
  add(age.result, age.reasons);

  // 3-4. 신청 방식·기간·정원 (취소·종료 행사는 계산하지 않는다)
  let application: EligibilityOutput["application"] = null;
  if (!timing.closed) {
    const availability = getApplicationAvailability(event, now);
    application = availability.application;
    add(availability.result, availability.reasons);
  }

  return {
    result: combine(results),
    reasons,
    application,
    age_check: age.age_check,
    hidden: age.hidden,
  };
}

function evaluateAudience(
  event: Pick<EligibilityEvent, "eligibility" | "eligible_university">,
  viewer: Viewer | null,
  parentOf: UniversityParentOf,
): { result: RuleResult; reason: ReasonCode | null } {
  switch (event.eligibility) {
    case "public":
      return { result: "pass", reason: null };
    case "unknown":
      return { result: "unknown", reason: "ELIGIBILITY_UNKNOWN" };
    case "students_only":
      if (viewer?.student_verified) return { result: "pass", reason: null };
      return unverified(viewer);
    case "specific_university": {
      const required = normalizeUniversity(event.eligible_university);
      if (required === null) return { result: "unknown", reason: "ELIGIBILITY_UNKNOWN" };
      if (viewer?.student_verified) {
        const verified = normalizeUniversity(viewer.verified_university);
        if (verified === null) return { result: "unknown", reason: "UNIVERSITY_UNCONFIRMED" };
        return compareUniversity(required, verified, parentOf);
      }
      return unverified(viewer);
    }
  }
}

/**
 * 검증 소속과 자격 코드 비교 (DATA_CONTRACT v1.0 대학·캠퍼스).
 * - 대학 전체 조건: 검증 소속의 대학(캠퍼스면 상위 대학)과 비교
 * - 캠퍼스 한정 조건: 검증된 그 캠퍼스만 일치. 대학만 확인되고 캠퍼스를 모르면 UNIVERSITY_UNCONFIRMED
 */
function compareUniversity(
  required: string,
  verified: string,
  parentOf: UniversityParentOf,
): { result: RuleResult; reason: ReasonCode | null } {
  const requiredParent = parentOf(required);
  const verifiedParent = parentOf(verified);
  const pass = { result: "pass", reason: null } as const;
  const mismatch = { result: "ineligible", reason: "SCHOOL_MISMATCH" } as const;

  if (requiredParent === null) {
    // 대학 전체 조건
    return (verifiedParent ?? verified) === required ? pass : mismatch;
  }
  // 캠퍼스 한정 조건
  if (verified === required) return pass;
  if (verifiedParent === null && verified === requiredParent) {
    return { result: "unknown", reason: "UNIVERSITY_UNCONFIRMED" };
  }
  return mismatch;
}

/** 미인증 이용자: 자기 신고 비대학생이면 불가, 그 외(비로그인 포함)는 인증 필요 */
function unverified(viewer: Viewer | null): { result: RuleResult; reason: ReasonCode } {
  if (viewer?.student_status === "non_student") {
    return { result: "ineligible", reason: "STUDENT_REQUIRED" };
  }
  return { result: "needs_verification", reason: "VERIFICATION_REQUIRED" };
}

function normalizeUniversity(code: string | null): string | null {
  if (!code || code === OTHER_UNIVERSITY_CODE) return null;
  return code;
}

function combine(results: RuleResult[]): EligibilityResult {
  if (results.includes("ineligible")) return "ineligible";
  if (results.includes("unknown")) return "unknown";
  if (results.includes("needs_verification")) return "needs_verification";
  return "eligible";
}
