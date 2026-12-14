import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { canCancelApplication, isActive, mergeApplications, parseApplicationStore, upsert } from "./store";

const app = (event_id: string, status: "submitted" | "accepted" | "rejected" | "canceled" = "submitted") => ({
  event_id,
  status,
  applied_at: "2026-11-30T12:00:00+09:00",
});

describe("시연용 참가 신청 저장", () => {
  it("기본 내역 위에 변경분을 덮어쓴다 (같은 행사는 변경분 우선)", () => {
    const merged = mergeApplications([app("a", "accepted"), app("b")], [app("b", "canceled"), app("c")]);
    expect(merged.map((x) => `${x.event_id}:${x.status}`)).toEqual(["b:canceled", "c:submitted", "a:accepted"]);
  });

  it("다시 신청하면 이전 취소 기록을 대체한다", () => {
    expect(upsert([app("a", "canceled")], app("a"))).toEqual([app("a")]);
  });

  it("진행 중 신청: 승인 대기·승인만", () => {
    expect(isActive(app("a"))).toBe(true);
    expect(isActive(app("a", "accepted"))).toBe(true);
    expect(isActive(app("a", "canceled"))).toBe(false);
    expect(isActive(undefined)).toBe(false);
  });

  it("취소 가능: 시작 전, 취소되지 않은 행사의 진행 중 신청", () => {
    const future = { start_at: "2026-12-20T19:00:00+09:00", status: "active" };
    expect(canCancelApplication(app("a"), future, NOW)).toBe(true);
    expect(canCancelApplication(app("a", "rejected"), future, NOW)).toBe(false);
    expect(canCancelApplication(app("a"), { ...future, start_at: "2026-09-02T19:00:00+09:00" }, NOW)).toBe(false);
    expect(canCancelApplication(app("a"), { ...future, status: "canceled" }, NOW)).toBe(false);
  });

  it("쿠키: 잘못된 항목은 버린다", () => {
    expect(parseApplicationStore("nope")).toEqual({});
    const s = parseApplicationStore(JSON.stringify({ student: [app("a"), { event_id: "b", status: "paid", applied_at: "x" }, { event_id: "c" }] }));
    expect(s.student).toEqual([app("a")]);
  });
});
