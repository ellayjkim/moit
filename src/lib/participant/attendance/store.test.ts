import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { canMarkAttended, keepsAttendance, parseAttendanceStore, toggleAttended } from "./store";

describe("시연용 다녀왔어요 기록", () => {
  it("실제 종료 처리(ended_at)된, 취소되지 않은 행사만 새로 표시한다", () => {
    expect(canMarkAttended({ status: "ended", ended_at: "2026-09-02T21:10:00+09:00" }, NOW)).toBe(true);
    expect(canMarkAttended({ status: "active", ended_at: null }, NOW)).toBe(false); // 시작만 했고 종료 처리 전
    expect(canMarkAttended({ status: "ended", ended_at: "2027-01-01T21:00:00+09:00" }, NOW)).toBe(false);
    expect(canMarkAttended({ status: "canceled", ended_at: "2026-09-02T21:10:00+09:00" }, NOW)).toBe(false);
    // 종료 뒤 공개 조회에서 빠져 요약만 남은 기록 전용 행사(ended_at 없음)는 서버 상태 ended로 판단
    expect(canMarkAttended({ status: "ended", ended_at: null }, NOW)).toBe(true);
  });

  it("기록 뒤 취소된 행사는 새로 표시할 수 없지만 기록은 남아 해제할 수 있다", () => {
    expect(keepsAttendance({ status: "canceled", ended_at: null }, NOW)).toBe(true);
    expect(keepsAttendance({ status: "active", ended_at: null }, NOW)).toBe(false);
  });

  it("표시 ↔ 취소, 쿠키의 잘못된 값은 버린다", () => {
    expect(toggleAttended(["a"], "b")).toEqual(["b", "a"]);
    expect(toggleAttended(["a", "b"], "a")).toEqual(["b"]);
    expect(parseAttendanceStore("x")).toEqual({});
    expect(parseAttendanceStore(JSON.stringify({ student: ["a", 1, "a"] }))).toEqual({ student: ["a"] });
  });
});
