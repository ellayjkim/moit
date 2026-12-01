import { parseDate, toKstDate, toMs } from "@/lib/shared/event-state/kst";
import type { AgeCheck, EligibilityEvent, ReasonCode, RuleResult, Viewer } from "./types";

export interface AgeRequirementOutput {
  result: Extract<RuleResult, "pass" | "unknown" | "ineligible">;
  reasons: ReasonCode[];
  age_check: AgeCheck;
  /** 주류 기준 미충족 — 어떤 목록·지도에도 표시하지 않는다 */
  hidden: boolean;
}

type AgeEvent = Pick<
  EligibilityEvent,
  "age_policy" | "alcohol_age_rule_applies" | "organizer_min_age" | "start_at"
>;

/** 주류 기준: 기준일 연도 − 출생 연도 ≥ 19 */
export const ALCOHOL_MIN_YEAR_AGE = 19;

/**
 * 연령 판정 (F1 3-3).
 * 기준일 = max(start_at의 KST 날짜, now의 KST 날짜). 생년월일이 없으면 미충족으로 추측하지 않는다.
 */
export function evaluateAgeRequirement(
  event: AgeEvent,
  viewer: Viewer | null,
  now: number,
): AgeRequirementOutput {
  if (event.age_policy === "unrestricted") return pass("none");
  if (event.age_policy === "unknown") return unknown("AGE_UNCONFIRMED");

  // restricted
  const minAge = event.organizer_min_age;
  if (!event.alcohol_age_rule_applies && minAge === null) return unknown("AGE_UNCONFIRMED");

  const birth = parseDate(viewer?.birth_date);
  if (!birth) return unknown("BIRTH_DATE_REQUIRED");

  const start = toMs(event.start_at);
  if (start === null) return unknown("TIME_UNKNOWN");

  const baseDate = parseDate(maxDate(toKstDate(start), toKstDate(now)));
  if (!baseDate) return unknown("TIME_UNKNOWN");

  const reasons: ReasonCode[] = [];
  let hidden = false;

  if (event.alcohol_age_rule_applies && baseDate[0] - birth[0] < ALCOHOL_MIN_YEAR_AGE) {
    reasons.push("ALCOHOL_AGE_MISMATCH");
    hidden = true;
  }
  if (minAge !== null && internationalAge(birth, baseDate) < minAge) {
    reasons.push("AGE_MISMATCH");
  }

  if (reasons.length > 0) {
    return { result: "ineligible", reasons, age_check: "none", hidden };
  }
  return pass("onsite_id_required");
}

/** 만 나이 (생일 당일부터 한 살 더) */
export function internationalAge(
  birth: [number, number, number],
  on: [number, number, number],
): number {
  const [by, bm, bd] = birth;
  const [y, m, d] = on;
  const beforeBirthday = m < bm || (m === bm && d < bd);
  return y - by - (beforeBirthday ? 1 : 0);
}

function maxDate(a: string, b: string): string {
  return a >= b ? a : b;
}

function pass(age_check: AgeCheck): AgeRequirementOutput {
  return { result: "pass", reasons: [], age_check, hidden: false };
}

function unknown(reason: ReasonCode): AgeRequirementOutput {
  return { result: "unknown", reasons: [reason], age_check: "none", hidden: false };
}
