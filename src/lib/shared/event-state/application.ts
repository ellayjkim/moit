import type {
  ApplicationState,
  EligibilityEvent,
  ReasonCode,
  RuleResult,
} from "@/lib/shared/eligibility/types";
import { toMs } from "./kst";

export interface ApplicationAvailability {
  application: ApplicationState;
  result: Extract<RuleResult, "pass" | "unknown" | "ineligible">;
  reasons: ReasonCode[];
}

type ApplicationEvent = Pick<
  EligibilityEvent,
  | "application_method"
  | "application_channel"
  | "application_start_at"
  | "application_deadline"
  | "application_open_confirmed"
  | "applications_manually_closed_at"
  | "capacity_limit"
  | "current_count"
>;

/**
 * 신청 방식·기간·정원 (F1 3-4).
 * 유효한 사전 신청에만 deadline_passed → manually_closed → not_open_yet → full → open 순서를 적용한다.
 * manually_closed·full·not_open_yet은 결과를 바꾸지 않는다(신청 버튼만 바뀐다).
 */
export function getApplicationAvailability(
  event: ApplicationEvent,
  now: number,
): ApplicationAvailability {
  // 1. 현장 방문·주최자 문의
  if (event.application_method === "walk_in" || event.application_method === "inquiry") {
    return { application: "not_required", result: "pass", reasons: [] };
  }
  // 2. 방식 미확인
  if (event.application_method === "unknown") {
    return unknownWith(["APPLICATION_METHOD_UNKNOWN"]);
  }
  // 2b. 사전 신청인데 신청 수단 없음 — 유효하지 않은 조합. 이후 계산 안 함.
  if (event.application_channel === "none") {
    return unknownWith(["APPLICATION_METHOD_UNKNOWN"]);
  }

  // 3. 채널 미확인 — 이유만 담고 아래를 계속 계산한다.
  const reasons: ReasonCode[] =
    event.application_channel === "unknown" ? ["APPLICATION_METHOD_UNKNOWN"] : [];

  const start = toMs(event.application_start_at);
  const deadline = toMs(event.application_deadline);

  // 4. 마감 없음
  if (deadline === null) {
    return unknownWith([...reasons, "APPLICATION_PERIOD_UNKNOWN"]);
  }
  // 4b. 잘못된 기간
  if (start !== null && start >= deadline) {
    return unknownWith([...reasons, "APPLICATION_PERIOD_UNKNOWN"]);
  }
  // 5. 마감 도달
  if (deadline <= now) {
    return {
      application: "deadline_passed",
      result: "ineligible",
      reasons: [...reasons, "APPLICATION_CLOSED"],
    };
  }
  // 6. 시작 없음 + 주최자 '접수 중' 확인 없음
  if (start === null && !event.application_open_confirmed) {
    return unknownWith([...reasons, "APPLICATION_PERIOD_UNKNOWN"]);
  }

  const result = reasons.length > 0 ? "unknown" : "pass";

  // 7. 주최자 수동 마감
  if (event.applications_manually_closed_at !== null) {
    return { application: "manually_closed", result, reasons };
  }
  // 8. 신청 시작 전
  if (start !== null && start > now) {
    return { application: "not_open_yet", result, reasons };
  }
  // 9. 내부 신청 정원 도달 (외부·현장의 모르는 인원은 만석으로 보지 않는다)
  if (
    event.application_channel === "internal" &&
    event.capacity_limit !== null &&
    event.current_count !== null &&
    event.current_count >= event.capacity_limit
  ) {
    return { application: "full", result, reasons };
  }
  // 10. 그 외
  return { application: "open", result, reasons };
}

function unknownWith(reasons: ReasonCode[]): ApplicationAvailability {
  return { application: "unknown", result: "unknown", reasons };
}
