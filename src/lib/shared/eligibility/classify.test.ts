import { describe, expect, it } from "vitest";
import { classifyForList, type ListGroup, type MapPin } from "./classify";
import { getApplyAction } from "./apply-action";
import type { EligibilityResult, PreferenceMatch } from "./types";

interface Case {
  id: string;
  note: string;
  filterOn: boolean[];
  result: EligibilityResult;
  hidden?: boolean;
  direct: PreferenceMatch;
  saved?: PreferenceMatch;
  group: ListGroup;
  pin: MapPin;
  checkKind?: "eligibility" | "preference";
}

// 7-3 classifyForList (정렬 L09~L11·L16~L18은 sort.test.ts)
const cases: Case[] = [
  { id: "L01", note: "참여 가능", filterOn: [true], result: "eligible", direct: "match", saved: "match", group: "eligible", pin: "eligible" },
  { id: "L02", note: "저장 조건 불일치", filterOn: [true], result: "eligible", direct: "match", saved: "mismatch", group: "hidden", pin: "none" },
  { id: "L03", note: "내 조건 확인 필요", filterOn: [true], result: "eligible", direct: "match", saved: "unknown", group: "check_needed", pin: "unknown", checkKind: "preference" },
  { id: "L04", note: "참여 조건 확인 필요", filterOn: [true], result: "unknown", direct: "match", saved: "match", group: "check_needed", pin: "unknown", checkKind: "eligibility" },
  { id: "L05", note: "인증 시 참여 가능", filterOn: [true], result: "needs_verification", direct: "match", saved: "match", group: "needs_verification", pin: "verification" },
  { id: "L06", note: "인증 필요 + 저장 조건 unknown", filterOn: [true], result: "needs_verification", direct: "match", saved: "unknown", group: "check_needed", pin: "unknown", checkKind: "preference" },
  { id: "L07", note: "ON 참여 불가", filterOn: [true], result: "ineligible", direct: "match", saved: "match", group: "hidden", pin: "none" },
  { id: "L08", note: "OFF 참여 불가 (저장 조건 무시)", filterOn: [false], result: "ineligible", direct: "match", saved: "mismatch", group: "ineligible", pin: "gray" },
  { id: "L08b", note: "OFF는 저장 조건 무시", filterOn: [false], result: "eligible", direct: "match", saved: "mismatch", group: "all", pin: "eligible" },
  { id: "L12", note: "주류 기준 미충족은 ON/OFF 모두 숨김", filterOn: [true, false], result: "ineligible", hidden: true, direct: "match", group: "hidden", pin: "none" },
  { id: "L13", note: "OFF 주최자 최소 나이 미충족", filterOn: [false], result: "ineligible", direct: "match", group: "ineligible", pin: "gray" },
  { id: "L14", note: "지역 선택 + 코드 없음", filterOn: [true, false], result: "eligible", direct: "unknown", saved: "match", group: "direct_unknown", pin: "none" },
  { id: "L14b", note: "OFF 참여 불가여도 회색 핀·참여 불가 묶음 아님", filterOn: [false], result: "ineligible", direct: "unknown", group: "direct_unknown", pin: "none" },
  { id: "L14c", note: "ON 참여 불가는 순서 3이 먼저", filterOn: [true], result: "ineligible", direct: "unknown", saved: "match", group: "hidden", pin: "none" },
  { id: "L15", note: "OFF 직접 조건 불일치", filterOn: [false], result: "eligible", direct: "mismatch", group: "hidden", pin: "none" },
];

describe("classifyForList", () => {
  const expanded = cases.flatMap((c) => c.filterOn.map((on) => ({ ...c, on, label: on ? "ON" : "OFF" })));
  it.each(expanded)("$id $label $note", (c) => {
    const out = classifyForList({
      eligibility: { result: c.result, hidden: c.hidden ?? false },
      direct: { match: c.direct },
      saved: { match: c.saved ?? "match" },
      filterOn: c.on,
    });
    expect(out.group).toBe(c.group);
    expect(out.pin).toBe(c.pin);
    expect(out.checkKind).toBe(c.checkKind);
  });

  it("OFF 전체 목록은 판정 핀을 보인다", () => {
    const pin = (result: EligibilityResult) =>
      classifyForList({ eligibility: { result, hidden: false }, direct: { match: "match" }, saved: { match: "match" }, filterOn: false }).pin;
    expect(pin("unknown")).toBe("unknown");
    expect(pin("needs_verification")).toBe("verification");
  });

  it("L03 확인 필요 묶음이어도 신청 버튼은 활성", () => {
    const action = getApplyAction({
      availability: "available",
      eligibility: { result: "eligible", reasons: [], application: "open", age_check: "none" },
      event: { application_method: "advance", application_channel: "internal", application_start_at: null },
      isLoggedIn: true,
    });
    expect(action).toMatchObject({ kind: "apply", enabled: true });
  });
});
