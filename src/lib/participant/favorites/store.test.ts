import { describe, expect, it } from "vitest";
import { parseFavoriteStore, savedIdsFor, toggleId } from "./store";

describe("시연용 관심 저장", () => {
  it("형식이 틀린 값은 버리고 중복을 없앤다", () => {
    expect(parseFavoriteStore(undefined)).toEqual({});
    expect(parseFavoriteStore("{")).toEqual({});
    expect(parseFavoriteStore(JSON.stringify({ student: ["a", "a", 3, "b"], x: "no" }))).toEqual({ student: ["a", "b"] });
  });

  it("쿠키에 이 이용자 항목이 없으면 기본 저장 목록", () => {
    expect(savedIdsFor({}, "student", ["band"])).toEqual(["band"]);
    expect(savedIdsFor({ student: [] }, "student", ["band"])).toEqual([]);
  });

  it("저장 ↔ 해제, 새로 저장한 행사는 맨 앞", () => {
    expect(toggleId(["a", "b"], "c")).toEqual(["c", "a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("buildSavedList", async () => {
  const { buildSavedList } = await import("./build-saved");
  const { buildCanceledDemoEvent, buildMockEvents } = await import("@/lib/participant/events/mock-events");
  const { NOW, uBorn, VIEWERS } = await import("@/lib/shared/eligibility/test-fixtures");
  const events = [...buildMockEvents(NOW), buildCanceledDemoEvent(NOW)];

  it("저장 순서대로, 종료·취소는 링크 없이 상태만", () => {
    const list = buildSavedList(VIEWERS.U, events, ["demo-canceled-boardgame", "demo-band-live", "real-yuldoguk-busking", "nope"], NOW);
    expect(list.map((i) => [i.id, i.status, i.href])).toEqual([
      ["demo-canceled-boardgame", "canceled", null],
      ["demo-band-live", "active", "/events/demo-band-live"],
      ["real-yuldoguk-busking", "ended", null],
    ]);
    expect(list[1]).toMatchObject({ result: "eligible", applicationLabel: "신청 중" });
  });

  it("주류 기준 미충족 이용자에게는 주류 행사를 보여 주지 않는다", () => {
    expect(buildSavedList(uBorn("2010-01-01"), events, ["demo-engineering-hof"], NOW)).toEqual([]);
  });
});
