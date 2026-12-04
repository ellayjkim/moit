import { describe, expect, it } from "vitest";
import { sortWithinGroup, type SortableEvent, type SortOptions } from "./sort";
import { kst, NOW } from "./test-fixtures";

const promo = (promoted_at: string, active_until = kst("2026-12-03 00:00"), active = true) => ({
  active,
  promoted_at,
  active_until,
});

function item(id: string, over: Partial<SortableEvent> = {}): SortableEvent {
  return {
    id,
    start_at: kst("2026-12-06 18:00"),
    result: "eligible",
    application: "open",
    promotion: null,
    ...over,
  };
}

const ON: SortOptions = { now: NOW, group: "eligible", promotionEnabled: true };
const OFF: SortOptions = { now: NOW, group: "all", promotionEnabled: true };
const ids = (r: { items: SortableEvent[] }) => r.items.map((i) => i.id);

describe("sortWithinGroup", () => {
  it("L09 OFF 전체 목록, eligible + 홍보 active → 맨 위", () => {
    const r = sortWithinGroup(
      [item("a", { start_at: kst("2026-12-02 10:00") }), item("p", { promotion: promo(kst("2026-11-28 10:00")) })],
      OFF,
    );
    expect(ids(r)).toEqual(["p", "a"]);
    expect(r.promotedIds).toEqual(["p"]);
  });

  it("L10 OFF unknown + 홍보 active → 일반 순서", () => {
    const r = sortWithinGroup(
      [
        item("u", { result: "unknown", start_at: kst("2026-12-08 10:00"), promotion: promo(kst("2026-11-28 10:00")) }),
        item("a", { start_at: kst("2026-12-02 10:00") }),
      ],
      OFF,
    );
    expect(ids(r)).toEqual(["a", "u"]);
    expect(r.promotedIds).toEqual([]);
  });

  it("L11 active_until = now → 우대 안 함", () => {
    const r = sortWithinGroup(
      [
        item("p", { start_at: kst("2026-12-08 10:00"), promotion: promo(kst("2026-11-28 10:00"), kst("2026-12-01 12:00")) }),
        item("a", { start_at: kst("2026-12-02 10:00") }),
      ],
      ON,
    );
    expect(ids(r)).toEqual(["a", "p"]);
  });

  it("L16 full + 홍보 active → 우대 없음", () => {
    const r = sortWithinGroup(
      [
        item("f", { application: "full", start_at: kst("2026-12-08 10:00"), promotion: promo(kst("2026-11-28 10:00")) }),
        item("a", { start_at: kst("2026-12-02 10:00") }),
      ],
      ON,
    );
    expect(ids(r)).toEqual(["a", "f"]);
  });

  it("L17 not_open_yet + 홍보 active → 맨 위", () => {
    const r = sortWithinGroup(
      [
        item("a", { start_at: kst("2026-12-02 10:00") }),
        item("n", { application: "not_open_yet", start_at: kst("2026-12-08 10:00"), promotion: promo(kst("2026-11-28 10:00")) }),
      ],
      ON,
    );
    expect(ids(r)).toEqual(["n", "a"]);
  });

  it("L18 우대는 promoted_at 최신순, 일반은 start_at 오름차순(없으면 맨 뒤), 동률 id", () => {
    const r = sortWithinGroup(
      [
        item("g-null", { start_at: null }),
        item("g-2", { start_at: kst("2026-12-05 10:00") }),
        item("p-old", { promotion: promo(kst("2026-11-20 10:00")) }),
        item("g-1b", { start_at: kst("2026-12-03 10:00") }),
        item("g-1a", { start_at: kst("2026-12-03 10:00") }),
        item("p-new", { promotion: promo(kst("2026-11-29 10:00")) }),
      ],
      ON,
    );
    expect(ids(r)).toEqual(["p-new", "p-old", "g-1a", "g-1b", "g-2", "g-null"]);
  });

  it("우대는 지정된 위치(promotionEnabled)와 묶음(eligible·all)에서만", () => {
    const list = [item("a", { start_at: kst("2026-12-02 10:00") }), item("p", { start_at: kst("2026-12-08 10:00"), promotion: promo(kst("2026-11-28 10:00")) })];
    expect(ids(sortWithinGroup(list, { ...ON, promotionEnabled: false }))).toEqual(["a", "p"]);
    expect(ids(sortWithinGroup(list, { ...ON, group: "check_needed" }))).toEqual(["a", "p"]);
  });

  it("nextRefreshAt = 앞으로 올 active_until 중 가장 이른 시각", () => {
    const r = sortWithinGroup(
      [
        item("a", { promotion: promo(kst("2026-11-28 10:00"), kst("2026-12-03 00:00")) }),
        item("b", { promotion: promo(kst("2026-11-28 10:00"), kst("2026-12-02 09:00")) }),
        item("c", { promotion: promo(kst("2026-11-28 10:00"), kst("2026-12-01 12:00")) }),
      ],
      ON,
    );
    expect(r.nextRefreshAt).toBe(new Date(kst("2026-12-02 09:00")).toISOString());
    expect(sortWithinGroup([item("x")], ON).nextRefreshAt).toBeNull();
  });
});
