import { formatKstMonthDayTime, toMs } from "@/lib/shared/event-state/kst";
import { getReasonMessage, INELIGIBLE_REASONS, type ReasonMessageContext } from "./reasons";
import type { EligibilityEvent, EligibilityOutput } from "./types";

export type ApplyActionKind =
  | "unavailable"
  | "ineligible"
  | "login"
  | "verification_pending"
  | "check_needed"
  | "official_info"
  | "walk_in"
  | "contact"
  | "not_open_yet"
  | "closed"
  | "full"
  | "external_apply"
  | "apply"
  | "conditional_apply";

export interface ApplyAction {
  kind: ApplyActionKind;
  label: string;
  enabled: boolean;
  /** 외부로 이동하는 버튼의 링크 */
  href?: string;
  /** 연령 안내(현장 신분증 확인) 동의 후 신청 */
  requiresAgeNotice?: boolean;
}

export interface ApplyActionInput {
  /** 서버가 내려준 공개·신청 가능 여부. 비공개·정지·재검수·서버 오류는 unavailable. */
  availability: "available" | "unavailable";
  eligibility: Pick<EligibilityOutput, "result" | "reasons" | "application" | "age_check">;
  event: Pick<
    EligibilityEvent,
    "application_method" | "application_channel" | "application_start_at"
  >;
  isLoggedIn: boolean;
  /** 화면 표시용 링크·문구. 컬럼명은 DATA_CONTRACT 확정 후 호출하는 쪽에서 맞춘다. */
  links?: {
    /** 외부 신청 링크 */
    applicationUrl?: string | null;
    /** 공식 안내(외부 링크·SNS) */
    officialUrl?: string | null;
  };
  messageContext?: ReasonMessageContext;
}

/**
 * 신청 버튼 (F1 3-5). 판정 결과·접수 상태·채널로만 정한다. 목록 묶음·탐색 선호와는 관계없다.
 * 화면용 계산이며 권한의 근거는 F4 서버 재검증이다.
 */
export function getApplyAction(input: ApplyActionInput): ApplyAction {
  const { eligibility, event, links = {} } = input;

  if (input.availability === "unavailable") {
    return disabled("unavailable", "지금은 신청할 수 없어요");
  }

  switch (eligibility.result) {
    case "ineligible": {
      const code = eligibility.reasons.find((r) => INELIGIBLE_REASONS.has(r));
      const message = code ? getReasonMessage(code, input.messageContext) : null;
      return disabled("ineligible", message ?? "참여할 수 없는 행사예요");
    }
    case "needs_verification":
      if (!input.isLoggedIn) return { kind: "login", label: "로그인하기", enabled: true };
      return disabled("verification_pending", "대학생 인증 후 신청 가능(제공 예정)");
    case "unknown":
      return checkNeeded(links.officialUrl);
    case "eligible":
      break;
  }

  switch (eligibility.application) {
    case "not_required":
      if (event.application_method === "inquiry") {
        return links.officialUrl
          ? { kind: "contact", label: "주최자에게 문의하기", enabled: true, href: links.officialUrl }
          : disabled("contact", "주최자에게 문의하기");
      }
      return disabled("walk_in", "현장 방문 행사예요");
    case "not_open_yet": {
      const start = toMs(event.application_start_at);
      return disabled(
        "not_open_yet",
        start === null ? "신청 시작 전이에요" : `${formatKstMonthDayTime(start)} 신청 시작`,
      );
    }
    case "manually_closed":
    case "deadline_passed":
      return disabled("closed", "신청이 마감되었어요");
    case "full":
      return disabled("full", "정원 마감");
    case "open":
      if (event.application_channel === "external") {
        return links.applicationUrl
          ? { kind: "external_apply", label: "공식 신청 링크로 이동", enabled: true, href: links.applicationUrl }
          : checkNeeded(links.officialUrl);
      }
      if (event.application_channel === "internal") {
        return eligibility.age_check === "onsite_id_required"
          ? { kind: "conditional_apply", label: "조건부 참가 신청하기", enabled: true, requiresAgeNotice: true }
          : { kind: "apply", label: "참가 신청하기", enabled: true };
      }
      return checkNeeded(links.officialUrl);
    case "unknown":
    case null:
      return checkNeeded(links.officialUrl);
  }
}

function checkNeeded(officialUrl: string | null | undefined): ApplyAction {
  if (officialUrl) {
    return { kind: "official_info", label: "공식 안내 보기", enabled: true, href: officialUrl };
  }
  return disabled("check_needed", "참여 조건 확인 필요");
}

function disabled(kind: ApplyActionKind, label: string): ApplyAction {
  return { kind, label, enabled: false };
}
