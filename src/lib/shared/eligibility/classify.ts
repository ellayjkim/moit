import type { EligibilityOutput, PreferenceOutput } from "./types";

export type ListGroup =
  /** 어떤 목록·지도에도 표시하지 않음 */
  | "hidden"
  /** 선택 조건 확인 필요 (접힘, 일치 목록에서 제외) */
  | "direct_unknown"
  /** 참여할 수 없는 행사 (필터 OFF, 맨 아래 접힘) */
  | "ineligible"
  /** 확인 필요 (필터 ON, 접힘) */
  | "check_needed"
  /** 인증 시 참여 가능 (필터 ON, 접힘) */
  | "needs_verification"
  /** 참여 가능 (필터 ON, 본 목록) */
  | "eligible"
  /** 전체 목록 (필터 OFF, 판정 배지 표시) */
  | "all";

export type MapPin =
  | "none"
  /** 회색 — 참여 불가 */
  | "gray"
  /** 흰 배경 + ? */
  | "unknown"
  /** 흰 배경 + 방패 */
  | "verification"
  /** 퍼플 */
  | "eligible";

export interface ListClassification {
  group: ListGroup;
  pin: MapPin;
  /**
   * 확인 필요 묶음의 문구 구분.
   * eligibility = "참여 조건 확인 필요", preference = "내 조건과 맞는지 확인 필요"
   */
  checkKind?: "eligibility" | "preference";
}

export interface ClassifyInput {
  eligibility: Pick<EligibilityOutput, "result" | "hidden">;
  /** 화면에서 직접 고른 조건 결과 (항상 적용) */
  direct: Pick<PreferenceOutput, "match">;
  /** 저장한 맞춤 조건 결과 (필터 ON일 때만 적용) */
  saved: Pick<PreferenceOutput, "match">;
  filterOn: boolean;
}

/**
 * 목록·지도 묶음 (F1 5장). 위에서부터 처음 맞는 줄을 적용한다.
 * 좌표가 없는 행사는 pin과 관계없이 핀을 만들지 않는다(호출하는 쪽에서 처리).
 */
export function classifyForList({
  eligibility,
  direct,
  saved,
  filterOn,
}: ClassifyInput): ListClassification {
  const { result } = eligibility;

  // 1. 주류 기준 미충족
  if (eligibility.hidden) return { group: "hidden", pin: "none" };
  // 2. 직접 조건 불일치
  if (direct.match === "mismatch") return { group: "hidden", pin: "none" };
  // 3. ON + (참여 불가 또는 저장 조건 불일치)
  if (filterOn && (result === "ineligible" || saved.match === "mismatch")) {
    return { group: "hidden", pin: "none" };
  }
  // 4. 직접 조건 판단 불가 (예: 지역을 골랐는데 지역 코드 없음) — 참여 불가여도 여기
  if (direct.match === "unknown") return { group: "direct_unknown", pin: "none" };
  // 5. OFF + 참여 불가
  if (!filterOn && result === "ineligible") return { group: "ineligible", pin: "gray" };

  if (filterOn) {
    // 6. 확인 필요
    if (result === "unknown") {
      return { group: "check_needed", pin: "unknown", checkKind: "eligibility" };
    }
    if (saved.match === "unknown") {
      return { group: "check_needed", pin: "unknown", checkKind: "preference" };
    }
    // 7. 인증 시 참여 가능
    if (result === "needs_verification") {
      return { group: "needs_verification", pin: "verification" };
    }
    // 8. 참여 가능
    return { group: "eligible", pin: "eligible" };
  }

  // 9. OFF 전체 목록 — 판정 핀
  return { group: "all", pin: pinForResult(result) };
}

function pinForResult(result: EligibilityOutput["result"]): MapPin {
  switch (result) {
    case "eligible":
      return "eligible";
    case "needs_verification":
      return "verification";
    case "unknown":
      return "unknown";
    case "ineligible":
      return "gray";
  }
}
