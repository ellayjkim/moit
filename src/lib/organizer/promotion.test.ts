import { describe, expect, it } from "vitest";
import { getPromotionUsage, promotionSeconds, type PromotionClock } from "./promotion";

const opened = "2026-12-05T00:00:00Z";
const now = Date.parse("2026-12-05T00:01:00Z");
const clock: PromotionClock = {
  status: "active", allocated_seconds: promotionSeconds(3), used_seconds: 30, active_since: opened,
};
const noDeadline = { eventEnd: null, applicationDeadline: null };

describe("promotion clock", () => {
  it("uses 3, 7 and 14 actual active days and only adds the current interval", () => {
    expect([promotionSeconds(3), promotionSeconds(7), promotionSeconds(14)]).toEqual([259200, 604800, 1209600]);
    expect(getPromotionUsage(clock, now, noDeadline).used_seconds).toBe(90);
    expect(getPromotionUsage({ ...clock, status: "paused" }, now, noDeadline)).toMatchObject({
      used_seconds: 30, active_until: null,
    });
  });

  it("stops at the earliest event deadline and preserves unused time", () => {
    const limit = "2026-12-05T00:00:45Z";
    expect(getPromotionUsage(clock, now, { ...noDeadline, applicationDeadline: limit })).toMatchObject({
      used_seconds: 75, remaining_seconds: 259125, active_until: null,
    });
    expect(getPromotionUsage(clock, Date.parse(opened), { ...noDeadline, applicationDeadline: limit }).active_until)
      .toBe("2026-12-05T00:00:45.000Z");
  });

  it("does not expose a promotion with exhausted time or a missing start", () => {
    expect(getPromotionUsage({ ...clock, used_seconds: 259190 }, now, noDeadline)).toMatchObject({
      used_seconds: 259200, remaining_seconds: 0, active_until: null,
    });
    expect(getPromotionUsage({ ...clock, active_since: null }, now, noDeadline).active_until).toBeNull();
  });
});
