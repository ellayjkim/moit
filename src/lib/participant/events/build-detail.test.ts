import { describe, expect, it } from "vitest";
import { BASE_EVENT, NOW, uBorn, VIEWERS } from "@/lib/shared/eligibility/test-fixtures";
import { buildEventDetailView } from "./build-detail";
import type { ParticipantEvent } from "./types";

function ev(over: Partial<ParticipantEvent> = {}): ParticipantEvent {
  return {
    ...BASE_EVENT,
    id: "e1",
    title: "대학 연합 밴드 공연",
    organizer_name: "연합 밴드 동아리",
    venue_name: "신촌 라이브홀",
    poster: { kind: "block", tone: "purple", kicker: "", headline: "BAND" },
    application_url: null,
    official_url: null,
    updated_at: "2026-11-29T14:20:00+09:00",
    ended_at: null,
    latitude: 37.5573,
    longitude: 126.9369,
    is_demo: true,
    ...over,
  };
}

const row = (view: ReturnType<typeof buildEventDetailView>, label: string) =>
  view?.rows.find((r) => r.label === label);

describe("buildEventDetailView", () => {
  it("숨김(주류 기준 미충족)·종료·취소 행사는 상세도 없다", () => {
    const alcohol = ev({ age_policy: "restricted", alcohol_age_rule_applies: true });
    expect(buildEventDetailView(alcohol, uBorn("2010-01-01"), NOW)).toBeNull();
    expect(buildEventDetailView(ev({ status: "canceled" }), null, NOW)).toBeNull();
    expect(buildEventDetailView(ev({ status: "ended" }), null, NOW)).toBeNull();
  });

  it("내부 신청 + 접수 중 → 신청 화면 링크, 정원 막대", () => {
    const view = buildEventDetailView(ev({ capacity_limit: 30, current_count: 18 }), VIEWERS.U, NOW)!;
    expect(view.result).toBe("eligible");
    expect(view.action).toMatchObject({ kind: "apply", enabled: true, href: "/events/e1/apply" });
    expect(view.capacity).toEqual({
      kind: "progress",
      current: 18,
      limit: 30,
      percent: 60,
      remainingText: "12명 추가 신청 가능",
      full: false,
    });
    expect(view.reasons).toEqual([]);
    expect(view.updatedText).toBe("최종 수정 11.29(일) 14:20");
  });

  it("만석 → 정원 마감, 신청 버튼 비활성", () => {
    const view = buildEventDetailView(ev({ capacity_limit: 30, current_count: 30 }), VIEWERS.U, NOW)!;
    expect(view.capacity).toMatchObject({ kind: "progress", full: true, remainingText: "정원 마감" });
    expect(view.action).toMatchObject({ kind: "full", enabled: false });
  });

  it("연령 제한 충족 → 현장 신분증 확인 + 조건부 신청", () => {
    const view = buildEventDetailView(
      ev({ age_policy: "restricted", alcohol_age_rule_applies: true, category: "day_hof" }),
      VIEWERS.U,
      NOW,
    )!;
    expect(view.onsiteIdCheck).toBe(true);
    expect(view.action).toMatchObject({ kind: "conditional_apply", href: "/events/e1/apply", requiresAgeNotice: true });
    expect(row(view, "연령")?.value).toContain("주류 관련 법적 기준");
  });

  it("비로그인 + 연령 제한 → 확인 필요(생년월일), 신청 불가", () => {
    const view = buildEventDetailView(ev({ age_policy: "restricted", alcohol_age_rule_applies: true }), null, NOW)!;
    expect(view.result).toBe("unknown");
    expect(view.reasons).toEqual([{ tone: "check", text: "생년월일을 입력하면 참여 가능 여부를 알려 드려요" }]);
    expect(view.action).toMatchObject({ kind: "check_needed", enabled: false });
  });

  it("특정 학교 + 비로그인 → 인증 시 참여 가능, 로그인하기", () => {
    const view = buildEventDetailView(ev({ eligibility: "specific_university", eligible_university: "yonsei" }), null, NOW)!;
    expect(view.result).toBe("needs_verification");
    expect(row(view, "참여 대상")?.value).toBe("연세대학교 학생만");
    expect(view.action).toMatchObject({ kind: "login", enabled: true });
  });

  it("학교 불일치 → 학교명이 들어간 이유", () => {
    const view = buildEventDetailView(
      ev({ eligibility: "specific_university", eligible_university: "sogang" }),
      VIEWERS.V_YONSEI,
      NOW,
    )!;
    expect(view.reasons).toEqual([{ tone: "ineligible", text: "서강대학교 학생만 참여할 수 있어요" }]);
    expect(view.action).toMatchObject({ kind: "ineligible", label: "서강대학교 학생만 참여할 수 있어요" });
  });

  it("외부 신청 → 공식 링크, 정원은 총정원만", () => {
    const view = buildEventDetailView(
      ev({ application_channel: "external", application_url: "https://example.com/a", capacity_limit: 40, current_count: null }),
      VIEWERS.U,
      NOW,
    )!;
    expect(view.action).toMatchObject({ kind: "external_apply", href: "https://example.com/a" });
    expect(view.capacity).toEqual({ kind: "total", limit: 40 });
    expect(row(view, "참가비")?.note).toBeUndefined();
  });

  it("일시·신청 기간·참가비 문구", () => {
    const view = buildEventDetailView(ev({ application_deadline: "2026-12-04T00:00:00+09:00", application_deadline_is_date_only: true }), VIEWERS.U, NOW)!;
    expect(row(view, "일시")?.value).toBe("2026.12.06(일) 18:00 – 21:00");
    expect(row(view, "신청 기간")).toMatchObject({ value: "11.20(금) 00:00 – 12.03(목)까지", badge: "마감 D-2" });
    expect(row(view, "참가비")).toMatchObject({ value: "5,000원" });
    expect(row(view, "참가비")?.note).toContain("신청 승인 후");
    expect(view.capacity).toEqual({ kind: "unlimited" });
  });

  it("현장 방문 행사는 신청 기간 행이 없고 신청 버튼 대신 안내", () => {
    const view = buildEventDetailView(ev({ application_method: "walk_in", application_channel: "none" }), VIEWERS.U, NOW)!;
    expect(row(view, "신청 기간")).toBeUndefined();
    expect(row(view, "참여 방식")?.value).toBe("현장 방문 · 신청 없이 방문");
    expect(view.action).toMatchObject({ kind: "walk_in", enabled: false });
    expect(view.capacity).toBeNull();
  });
});

describe("연령 제한 안내 (주류 기준 문구는 주류 행사만)", () => {
  it("주최자 최소 나이만 있는 행사에는 주류 기준이 없다", () => {
    const view = buildEventDetailView(ev({ age_policy: "restricted", organizer_min_age: 20 }), VIEWERS.U, NOW)!;
    expect(view.ageNotice).toEqual({ alcohol: false, organizerMinAge: 20 });
    expect(row(view, "연령")?.value).not.toContain("주류");
    expect(view.action).toMatchObject({ kind: "conditional_apply", requiresAgeNotice: true });
  });
  it("주류 행사는 주류 기준 문구", () => {
    const view = buildEventDetailView(ev({ age_policy: "restricted", alcohol_age_rule_applies: true }), VIEWERS.U, NOW)!;
    expect(view.ageNotice).toEqual({ alcohol: true, organizerMinAge: null });
    expect(row(view, "연령")?.value).toContain("주류 관련 법적 기준");
  });
  it("연령 제한 없는 행사는 안내 없음", () => {
    expect(buildEventDetailView(ev(), VIEWERS.U, NOW)!.ageNotice).toBeNull();
  });
});
