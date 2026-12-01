import { describe, expect, it } from "vitest";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import { BASE_EVENT, NOW, VIEWERS } from "@/lib/shared/eligibility/test-fixtures";
import { buildHomeView, homeHref, parseHomeQuery, type HomeQuery } from "./build-home";

const ALL: HomeQuery = { category: null, region: null, q: "", filterOn: false };

function ev(id: string, over: Partial<ParticipantEvent> = {}): ParticipantEvent {
  return {
    ...BASE_EVENT,
    id,
    title: id,
    organizer_name: null,
    venue_name: null,
    poster: { kind: "block", tone: "muted", kicker: "", headline: id },
    application_url: null,
    official_url: null,
    updated_at: null,
    ended_at: null,
    latitude: 37.5573,
    longitude: 126.9369,
    is_demo: true,
    ...over,
  };
}

const ids = (cards: { id: string }[]) => cards.map((c) => c.id);

describe("parseHomeQuery / homeHref", () => {
  it("알 수 없는 값은 버린다", () => {
    expect(parseHomeQuery({ category: "nope", region: ["hongdae_area", "x"], q: "  재즈 " })).toEqual({
      category: null,
      region: "hongdae_area",
      q: "재즈",
      filterOn: false,
    });
    expect(parseHomeQuery({ filter: "on" }).filterOn).toBe(true);
  });

  it("현재 조건을 유지하며 일부만 바꾼다", () => {
    const q: HomeQuery = { category: "performance", region: "sinchon_area", q: "", filterOn: false };
    expect(homeHref(q, { category: null })).toBe("/home?region=sinchon_area");
    expect(homeHref(ALL, {})).toBe("/home");
    expect(homeHref(q, { filterOn: true })).toBe("/home?region=sinchon_area&category=performance&filter=on");
  });
});

describe("buildHomeView", () => {
  it("종료 행사는 자동 제외, 주류 기준 미충족(hidden)은 어디에도 없다", () => {
    const events = [
      ev("ended", { status: "ended" }),
      ev("alcohol", { age_policy: "restricted", alcohol_age_rule_applies: true }),
      ev("ok"),
    ];
    const young = { ...VIEWERS.U, birth_date: "2010-01-01" };
    const view = buildHomeView(events, young, ALL, NOW);
    expect(ids(view.main)).toEqual(["ok"]);
    expect(view.ineligible).toEqual([]);
    expect(view.directUnknown).toEqual([]);
  });

  it("참여 불가는 접힌 묶음으로, 이유 문구를 함께", () => {
    const view = buildHomeView([ev("closed", { application_deadline: "2026-11-30T00:00:00+09:00" })], null, ALL, NOW);
    expect(view.main).toEqual([]);
    expect(view.ineligible[0]).toMatchObject({ id: "closed", reasonText: "신청이 마감되었어요" });
  });

  it("지역을 고르면 지역 코드 없는 행사는 '선택 조건 확인 필요'로 (참여 불가여도)", () => {
    const events = [
      ev("no-region", { region_code: null }),
      ev("no-region-closed", { region_code: null, application_deadline: "2026-11-30T00:00:00+09:00" }),
      ev("hongdae", { region_code: "hongdae" }),
      ev("sinchon"),
    ];
    const view = buildHomeView(events, null, { ...ALL, region: "sinchon_area" }, NOW);
    expect(ids(view.main)).toEqual(["sinchon"]);
    expect(ids(view.directUnknown)).toEqual(["no-region", "no-region-closed"]);
    expect(view.directUnknown[0].reasonText).toBe("행사 지역이 확인되지 않았어요");
    expect(view.ineligible).toEqual([]);
  });

  it("'전체 지역'이면 지역 코드 없는 행사도 본 목록", () => {
    expect(ids(buildHomeView([ev("no-region", { region_code: null })], null, ALL, NOW).main)).toEqual(["no-region"]);
  });

  it("홍보 우대는 eligible + 활성 홍보만, '홍보' 라벨도 그 행사에만", () => {
    const promo = { active: true, promoted_at: "2026-11-28T10:00:00+09:00", active_until: "2026-12-03T00:00:00+09:00" };
    const events = [
      ev("early", { start_at: "2026-12-02T18:00:00+09:00", end_at: "2026-12-02T21:00:00+09:00" }),
      ev("promo", { promotion: promo }),
      ev("promo-unknown", { eligibility: "unknown", promotion: promo }),
    ];
    const view = buildHomeView(events, null, ALL, NOW);
    expect(ids(view.main)).toEqual(["promo", "early", "promo-unknown"]);
    expect(view.main.filter((c) => c.promoted).map((c) => c.id)).toEqual(["promo"]);
    expect(view.nextRefreshAt).toBe(new Date(promo.active_until).toISOString());
  });

  it("검색어는 제목·주최·장소에서 찾는다", () => {
    const events = [ev("a", { title: "캠퍼스 재즈 나이트" }), ev("b", { venue_name: "재즈 클럽" }), ev("c")];
    expect(ids(buildHomeView(events, null, { ...ALL, q: "재즈" }, NOW).main)).toEqual(["a", "b"]);
  });

  it("마감 임박: 접수 중이고 7일 이내, 마감 순, 최대 3건", () => {
    const at = (d: string) => `2026-12-${d}T00:00:00+09:00`;
    const events = [
      ev("d5", { application_deadline: at("05") }),
      ev("d3", { application_deadline: at("03"), capacity_limit: 30, current_count: 18 }),
      ev("d9", { application_deadline: at("09"), start_at: at("10"), end_at: at("11") }),
      ev("d4-date", { application_deadline: at("05"), application_deadline_is_date_only: true }),
      ev("d2", { application_deadline: at("02") }),
    ];
    const soon = buildHomeView(events, null, ALL, NOW).deadlineSoon;
    expect(ids(soon)).toEqual(["d2", "d3", "d4-date"]);
    expect(soon[1]).toMatchObject({ dday: "D-2", capacityText: "잔여 12명", deadlineText: "12.03(목) 00:00 마감" });
    expect(soon[2]).toMatchObject({ dday: "D-3", deadlineText: "12.04(금)까지" });
  });

  it("시연용 가상 데이터는 모두 is_demo이고 홈이 비지 않는다", () => {
    const events = buildMockEvents(NOW);
    expect(events.every((e) => e.is_demo)).toBe(true);
    const view = buildHomeView(events, null, ALL, NOW);
    expect(view.main.length).toBeGreaterThan(3);
    expect(view.main[0]).toMatchObject({ id: "demo-band-live", promoted: true });
  });
});

describe("실제 포스터 시연 데이터", () => {
  it("종료된 율도국 버스킹(2026.09.02)은 홈 어디에도 나오지 않는다", () => {
    const view = buildHomeView(buildMockEvents(NOW), null, ALL, NOW);
    const all = [...view.main, ...view.directUnknown, ...view.ineligible].map((c) => c.id);
    expect(all).not.toContain("real-yuldoguk-busking");
    expect(all).toContain("real-press-on");
  });
});

describe("개인 맞춤 필터 ON", () => {
  const ON = { ...ALL, filterOn: true };
  const saved = { categories: ["performance"], regions: ["sinchon"], maxFee: 10000 };

  it("참여 가능 + 저장 조건 일치만 본 목록, 참여 불가·저장 조건 불일치는 숨김", () => {
    const events = [
      ev("ok"),
      ev("hongdae", { region_code: "hongdae" }),
      ev("expensive", { fee: 20000 }),
      ev("closed", { application_deadline: "2026-11-30T00:00:00+09:00" }),
    ];
    const view = buildHomeView(events, VIEWERS.U, ON, NOW, saved);
    expect(view.filterOn).toBe(true);
    expect(ids(view.main)).toEqual(["ok"]);
    expect([...view.checkNeeded, ...view.verification, ...view.ineligible, ...view.directUnknown]).toEqual([]);
  });

  it("확인 필요 묶음은 '참여 조건'과 '내 조건'을 문구로 구분하고, 인증 필요는 따로 묶는다", () => {
    const events = [
      ev("fee-unknown", { fee: null }),
      ev("audience-unknown", { eligibility: "unknown" }),
      ev("students", { eligibility: "students_only" }),
    ];
    const view = buildHomeView(events, VIEWERS.U, ON, NOW, saved);
    expect(view.main).toEqual([]);
    expect(Object.fromEntries(view.checkNeeded.map((c) => [c.id, c.reasonText]))).toEqual({
      "fee-unknown": "내 조건과 맞는지 확인 필요 · 참가비가 확인되지 않았어요",
      "audience-unknown": "참여 조건 확인 필요 · 참여 대상이 확인되지 않았어요",
    });
    expect(ids(view.verification)).toEqual(["students"]);
  });

  it("비로그인이거나 저장 선호가 없으면 ON이 적용되지 않는다", () => {
    expect(buildHomeView([ev("ok")], null, ON, NOW, saved).filterOn).toBe(false);
    expect(buildHomeView([ev("ok")], VIEWERS.U, ON, NOW, null).filterOn).toBe(false);
  });

  it("ON에서도 홍보 우대는 참여 가능 행사에만", () => {
    const promo = { active: true, promoted_at: "2026-11-28T10:00:00+09:00", active_until: "2026-12-03T00:00:00+09:00" };
    const events = [
      ev("early", { start_at: "2026-12-02T18:00:00+09:00", end_at: "2026-12-02T21:00:00+09:00" }),
      ev("promo", { promotion: promo }),
    ];
    const view = buildHomeView(events, VIEWERS.U, ON, NOW, saved);
    expect(ids(view.main)).toEqual(["promo", "early"]);
    expect(view.main[0].promoted).toBe(true);
  });
});
