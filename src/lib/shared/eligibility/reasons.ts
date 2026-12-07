import { formatKstMonthDay, toMs } from "@/lib/shared/event-state/kst";
import type { ApplicationMethod, ApplicationState, ReasonCode } from "./types";

export interface ReasonMessageContext {
  /** SCHOOL_MISMATCH: 참여 가능한 학교 표시명 */
  universityName?: string | null;
  /** AGE_MISMATCH: 주최자 최소 만 나이 */
  organizerMinAge?: number | null;
}

/** 이유 코드 화면 문구 (F1 6장). 화면에 표시하지 않는 코드는 null. */
export function getReasonMessage(code: ReasonCode, ctx: ReasonMessageContext = {}): string | null {
  switch (code) {
    case "EVENT_CANCELED":
      return "취소된 행사예요";
    case "EVENT_ENDED":
      return "종료된 행사예요";
    case "TIME_UNKNOWN":
      return "행사 일시가 확인되지 않았어요";
    case "END_TIME_UNCONFIRMED":
      return "종료 일정이 아직 정해지지 않았어요";
    case "STUDENT_REQUIRED":
      return "대학생만 참여할 수 있어요";
    case "VERIFICATION_REQUIRED":
      return "대학생 인증 후 참여할 수 있어요";
    case "SCHOOL_MISMATCH":
      return ctx.universityName
        ? `${ctx.universityName} 학생만 참여할 수 있어요`
        : "지정된 학교 학생만 참여할 수 있어요";
    case "UNIVERSITY_UNCONFIRMED":
      return "인증된 학교 정보가 확인되지 않았어요";
    case "ELIGIBILITY_UNKNOWN":
      return "참여 대상이 확인되지 않았어요";
    case "AGE_UNCONFIRMED":
      return "연령 기준이 확인되지 않았어요";
    case "BIRTH_DATE_REQUIRED":
      return "생년월일을 입력하면 참여 가능 여부를 알려 드려요";
    case "AGE_MISMATCH":
      return ctx.organizerMinAge != null
        ? `주최자가 정한 연령 기준(만 ${ctx.organizerMinAge}세 이상)에 맞지 않아요`
        : "주최자가 정한 연령 기준에 맞지 않아요";
    case "ALCOHOL_AGE_MISMATCH":
      return null; // 행사 자체를 숨긴다
    case "APPLICATION_METHOD_UNKNOWN":
      return "참여 방법이 확인되지 않았어요";
    case "APPLICATION_PERIOD_UNKNOWN":
      return "신청 기간이 확인되지 않았어요";
    case "APPLICATION_CLOSED":
      return "신청이 마감되었어요";
    case "DATE_MISMATCH":
      return "선택한 날짜와 맞지 않아요";
    case "OVER_BUDGET":
      return "설정한 예산보다 참가비가 높아요";
    case "FEE_UNKNOWN":
      return "참가비가 확인되지 않았어요";
    case "CATEGORY_MISMATCH":
      return "선택한 카테고리가 아니에요";
    case "REGION_MISMATCH":
      return "선택한 지역이 아니에요";
    case "REGION_UNKNOWN":
      return "행사 지역이 확인되지 않았어요";
    case "QUERY_MISMATCH":
      return null;
  }
}

/** 판정을 ineligible로 만드는 이유 코드 */
export const INELIGIBLE_REASONS: ReadonlySet<ReasonCode> = new Set([
  "EVENT_CANCELED",
  "EVENT_ENDED",
  "STUDENT_REQUIRED",
  "SCHOOL_MISMATCH",
  "AGE_MISMATCH",
  "ALCOHOL_AGE_MISMATCH",
  "APPLICATION_CLOSED",
]);

/** 접수 상태 라벨 (F1 6장). 이유 코드와 섞지 않는다. */
export function getApplicationLabel(
  state: ApplicationState,
  opts: { method?: ApplicationMethod; applicationStartAt?: string | null } = {},
): string | null {
  switch (state) {
    case "not_open_yet": {
      const start = toMs(opts.applicationStartAt);
      return start === null ? "신청 예정" : `신청 예정 (${formatKstMonthDay(start)} 시작)`;
    }
    case "open":
      return "신청 중";
    case "deadline_passed":
    case "manually_closed":
      return "신청 마감";
    case "full":
      return "정원 마감";
    case "not_required":
      return opts.method === "inquiry" ? "주최자 문의" : "현장 방문";
    case "unknown":
      return null;
  }
}
