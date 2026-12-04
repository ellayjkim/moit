import type { EligibilityEvent, ReasonCode, RuleResult } from "@/lib/shared/eligibility/types";
import { toMs } from "./kst";

export interface EventTimingState {
  result: Extract<RuleResult, "pass" | "unknown" | "ineligible">;
  reason: ReasonCode | null;
  /** 취소·종료 행사. 접수 상태를 계산하지 않는다(application = null). */
  closed: boolean;
}

type TimingEvent = Pick<EligibilityEvent, "status" | "start_at" | "end_at" | "end_schedule_type">;

/**
 * 행사 상태·시간 판정 (F1 3-1). 시간 구간은 반열림 [start, end).
 * 시작이 지났다는 것만으로 종료 처리하지 않는다.
 */
export function getEventTimingState(event: TimingEvent, now: number): EventTimingState {
  if (event.status === "canceled") {
    return { result: "ineligible", reason: "EVENT_CANCELED", closed: true };
  }
  if (event.status === "ended") {
    return { result: "ineligible", reason: "EVENT_ENDED", closed: true };
  }

  const start = toMs(event.start_at);
  if (start === null) {
    return { result: "unknown", reason: "TIME_UNKNOWN", closed: false };
  }

  switch (event.end_schedule_type) {
    case "scheduled": {
      const end = toMs(event.end_at);
      if (end === null || end <= start) {
        return { result: "unknown", reason: "TIME_UNKNOWN", closed: false };
      }
      if (end <= now) {
        return { result: "ineligible", reason: "EVENT_ENDED", closed: true };
      }
      return { result: "pass", reason: null, closed: false };
    }
    case "undecided":
      if (start <= now) {
        return { result: "unknown", reason: "END_TIME_UNCONFIRMED", closed: false };
      }
      return { result: "pass", reason: null, closed: false };
    case "ongoing":
      return { result: "pass", reason: null, closed: false };
  }
}
