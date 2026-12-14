import { describe, expect, it } from "vitest";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import type { ListQuery } from "@/lib/participant/list/classify-events";
import { BASE_EVENT, NOW, uBorn } from "@/lib/shared/eligibility/test-fixtures";
import { buildMapView, DEFAULT_CENTER, mapHref } from "./build-map";

const ALL: ListQuery = { category: null, region: null, q: "", filterOn: false };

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

const pinOf = (view: ReturnType<typeof buildMapView>) => Object.fromEntries(view.items.map((i) => [i.id, i.pin]));

describe("buildMapView", () => {
  it("판정별 핀: 참여 가능 퍼플, 확인 필요 ?, 인증 필요 방패, 참여 불가 회색", () => {
    const view = buildMapView(
      [
        ev("ok"),
        ev("check", { eligibility: "unknown" }),
        ev("verify", { eligibility: "students_only" }),
        ev("closed", { application_deadline: "2026-11-30T00:00:00+09:00" }),
      ],
      null,
      ALL,
      NOW,
    );
    expect(pinOf(view)).toEqual({ ok: "eligible", check: "unknown", verify: "verification", closed: "gray" });
    expect(view.items.find((i) => i.id === "closed")?.group).toBe("ineligible");
  });

  it("좌표 없는 행사는 핀·지도 목록 없음, 숨김·종료는 아예 없음", () => {
    const view = buildMapView(
      [
        ev("no-coords", { latitude: null, longitude: null }),
        ev("alcohol", { age_policy: "restricted", alcohol_age_rule_applies: true }),
        ev("ended", { status: "ended" }),
        ev("ok"),
      ],
      uBorn("2010-01-01"),
      ALL,
      NOW,
    );
    expect(view.items.map((i) => i.id)).toEqual(["ok"]);
    expect(view.withoutCoordinates).toBe(1);
  });

  it("지역을 고르면 지역 코드 없는 행사는 핀 없이 '선택 조건 확인 필요'", () => {
    const view = buildMapView([ev("no-region", { region_code: null }), ev("ok")], null, { ...ALL, region: "sinchon_area" }, NOW);
    expect(view.items.find((i) => i.id === "no-region")).toMatchObject({ group: "direct_unknown", pin: "none" });
    expect(view.center).not.toEqual(DEFAULT_CENTER);
  });

  it("미리보기·상세 패널용 상세 뷰를 함께 준다", () => {
    const view = buildMapView([ev("ok", { capacity_limit: 30, current_count: 18 })], null, ALL, NOW);
    expect(view.items[0].detail).toMatchObject({ id: "ok", action: { kind: "apply", href: "/events/ok/apply" } });
    expect(view.items[0].detail.capacity).toMatchObject({ kind: "progress", current: 18, limit: 30 });
  });

  it("시연용 데이터: 홍보 행사가 목록 맨 앞, 연극 공연(좌표 없음)은 지도 밖", () => {
    const view = buildMapView(buildMockEvents(NOW), null, ALL, NOW);
    expect(view.items[0]).toMatchObject({ id: "demo-band-live", card: { promoted: true } });
    expect(view.items.some((i) => i.id === "demo-theater")).toBe(false);
    expect(view.withoutCoordinates).toBe(1);
  });

  it("mapHref는 / 기준으로 조건을 유지한다", () => {
    expect(mapHref({ ...ALL, category: "performance" }, { region: "hongdae_area" })).toBe(
      "/?region=hongdae_area&category=performance",
    );
    expect(mapHref(ALL, {})).toBe("/");
  });
});

describe("buildMapView — 맞춤 필터 ON", () => {
  it("확인 필요·인증 필요 묶음도 판정 핀을 보이고, 참여 불가는 핀 없이 숨김", async () => {
    const { VIEWERS } = await import("@/lib/shared/eligibility/test-fixtures");
    const view = buildMapView(
      [
        ev("ok"),
        ev("check", { fee: null }),
        ev("verify", { eligibility: "students_only" }),
        ev("closed", { application_deadline: "2026-11-30T00:00:00+09:00" }),
      ],
      VIEWERS.U,
      { ...ALL, filterOn: true },
      NOW,
      { maxFee: 10000 },
    );
    expect(view.filterOn).toBe(true);
    expect(view.items.map((i) => [i.id, i.group, i.pin])).toEqual([
      ["ok", "main", "eligible"],
      ["check", "check_needed", "unknown"],
      ["verify", "verification", "verification"],
    ]);
  });
});
