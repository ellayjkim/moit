import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { canMarkAttended, parseAttendanceStore, toggleAttended } from "./store";

describe("시연용 다녀왔어요 기록", () => {
  it("시작한, 취소되지 않은 행사만", () => {
    expect(canMarkAttended({ start_at: "2026-09-02T19:00:00+09:00", status: "active" }, NOW)).toBe(true);
    expect(canMarkAttended({ start_at: "2027-01-01T19:00:00+09:00", status: "active" }, NOW)).toBe(false);
    expect(canMarkAttended({ start_at: "2026-09-02T19:00:00+09:00", status: "canceled" }, NOW)).toBe(false);
    expect(canMarkAttended({ start_at: null, status: "active" }, NOW)).toBe(false);
  });

  it("표시 ↔ 취소, 쿠키의 잘못된 값은 버린다", () => {
    expect(toggleAttended(["a"], "b")).toEqual(["b", "a"]);
    expect(toggleAttended(["a", "b"], "a")).toEqual(["b"]);
    expect(parseAttendanceStore("x")).toEqual({});
    expect(parseAttendanceStore(JSON.stringify({ student: ["a", 1, "a"] }))).toEqual({ student: ["a"] });
  });
});
