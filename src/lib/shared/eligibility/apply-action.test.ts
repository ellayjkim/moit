import { describe, expect, it } from "vitest";
import { getApplyAction, type ApplyActionInput } from "./apply-action";
import { getApplicationLabel, getReasonMessage } from "./reasons";
import { kst } from "./test-fixtures";

function input(over: {
  availability?: ApplyActionInput["availability"];
  eligibility?: Partial<ApplyActionInput["eligibility"]>;
  event?: Partial<ApplyActionInput["event"]>;
  isLoggedIn?: boolean;
  links?: ApplyActionInput["links"];
  messageContext?: ApplyActionInput["messageContext"];
}): ApplyActionInput {
  return {
    availability: over.availability ?? "available",
    eligibility: { result: "eligible", reasons: [], application: "open", age_check: "none", ...over.eligibility },
    event: { application_method: "advance", application_channel: "internal", application_start_at: null, ...over.event },
    isLoggedIn: over.isLoggedIn ?? true,
    links: over.links,
    messageContext: over.messageContext,
  };
}

describe("getApplyAction (F1 3-5)", () => {
  it("서버 unavailable이면 다른 조건과 관계없이 비활성", () => {
    expect(getApplyAction(input({ availability: "unavailable" }))).toEqual({
      kind: "unavailable",
      label: "지금은 신청할 수 없어요",
      enabled: false,
    });
  });

  it("ineligible → 비활성 + 참여 불가 이유 문구", () => {
    const a = getApplyAction(
      input({
        eligibility: { result: "ineligible", reasons: ["TIME_UNKNOWN", "SCHOOL_MISMATCH"] },
        messageContext: { universityName: "서강대학교" },
      }),
    );
    expect(a).toEqual({ kind: "ineligible", label: "서강대학교 학생만 참여할 수 있어요", enabled: false });
  });

  it("needs_verification → 비로그인은 로그인하기, 로그인은 인증 예정 비활성", () => {
    const e = { result: "needs_verification" as const, reasons: ["VERIFICATION_REQUIRED" as const] };
    expect(getApplyAction(input({ eligibility: e, isLoggedIn: false }))).toMatchObject({ kind: "login", label: "로그인하기", enabled: true });
    expect(getApplyAction(input({ eligibility: e, isLoggedIn: true }))).toMatchObject({
      kind: "verification_pending",
      label: "대학생 인증 후 신청 가능(제공 예정)",
      enabled: false,
    });
  });

  it("unknown → 비활성 '참여 조건 확인 필요', 공식 링크가 있으면 '공식 안내 보기'", () => {
    const e = { result: "unknown" as const, reasons: ["FEE_UNKNOWN" as const] };
    expect(getApplyAction(input({ eligibility: e }))).toMatchObject({ kind: "check_needed", enabled: false, label: "참여 조건 확인 필요" });
    expect(getApplyAction(input({ eligibility: e, links: { officialUrl: "https://instagram.com/x" } }))).toMatchObject({
      kind: "official_info",
      enabled: true,
      href: "https://instagram.com/x",
    });
  });

  it("eligible + not_required → 현장 방문 안내 / 주최자 문의", () => {
    expect(getApplyAction(input({ eligibility: { application: "not_required" }, event: { application_method: "walk_in" } }))).toMatchObject({
      kind: "walk_in",
      label: "현장 방문 행사예요",
      enabled: false,
    });
    expect(
      getApplyAction(input({ eligibility: { application: "not_required" }, event: { application_method: "inquiry" }, links: { officialUrl: "https://instagram.com/x" } })),
    ).toMatchObject({ kind: "contact", label: "주최자에게 문의하기", enabled: true });
  });

  it("eligible + not_open_yet → 'MM.DD HH:mm 신청 시작' 비활성", () => {
    expect(
      getApplyAction(input({ eligibility: { application: "not_open_yet" }, event: { application_start_at: kst("2026-12-03 10:00") } })),
    ).toEqual({ kind: "not_open_yet", label: "12.03 10:00 신청 시작", enabled: false });
  });

  it("eligible + manually_closed / full", () => {
    expect(getApplyAction(input({ eligibility: { application: "manually_closed" } }))).toEqual({ kind: "closed", label: "신청이 마감되었어요", enabled: false });
    expect(getApplyAction(input({ eligibility: { application: "full" } }))).toEqual({ kind: "full", label: "정원 마감", enabled: false });
  });

  it("eligible + open + external → 공식 신청 링크", () => {
    expect(
      getApplyAction(input({ event: { application_channel: "external" }, links: { applicationUrl: "https://forms.example/apply" } })),
    ).toEqual({ kind: "external_apply", label: "공식 신청 링크로 이동", enabled: true, href: "https://forms.example/apply" });
  });

  it("eligible + open + internal → 참가 신청하기 / 연령 제한이면 조건부", () => {
    expect(getApplyAction(input({}))).toEqual({ kind: "apply", label: "참가 신청하기", enabled: true });
    expect(getApplyAction(input({ eligibility: { age_check: "onsite_id_required" } }))).toEqual({
      kind: "conditional_apply",
      label: "조건부 참가 신청하기",
      enabled: true,
      requiresAgeNotice: true,
    });
  });
});

describe("문구", () => {
  it("AGE_MISMATCH는 최소 나이를 넣는다", () => {
    expect(getReasonMessage("AGE_MISMATCH", { organizerMinAge: 20 })).toBe("주최자가 정한 연령 기준(만 20세 이상)에 맞지 않아요");
  });

  it("숨김 코드는 문구가 없다", () => {
    expect(getReasonMessage("ALCOHOL_AGE_MISMATCH")).toBeNull();
    expect(getReasonMessage("QUERY_MISMATCH")).toBeNull();
  });

  it("접수 상태 라벨", () => {
    expect(getApplicationLabel("not_open_yet", { applicationStartAt: kst("2026-12-03 10:00") })).toBe("신청 예정 (12.03 시작)");
    expect(getApplicationLabel("open")).toBe("신청 중");
    expect(getApplicationLabel("manually_closed")).toBe("신청 마감");
    expect(getApplicationLabel("not_required", { method: "inquiry" })).toBe("주최자 문의");
  });
});
