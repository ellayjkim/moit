import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { block, EMPTY_SAFETY, isReportTarget, parseSafetyStore, report, toFilter, unblock } from "./store";
import { resolveTarget } from "./targets";

describe("시연용 신고·차단", () => {
  it("차단·해제: 중복 없이 최근 순", () => {
    const s = block(block(EMPTY_SAFETY, "스팸계정"), "밤산책");
    expect(s.blocked).toEqual(["밤산책", "스팸계정"]);
    expect(block(s, "밤산책")).toBe(s);
    expect(unblock(s, "밤산책").blocked).toEqual(["스팸계정"]);
  });

  it("신고: 같은 대상은 한 번만", () => {
    const s = report(EMPTY_SAFETY, "post:post-band-collab", "spam", "2026-12-02T00:00:00Z");
    expect(report(s, "post:post-band-collab", "abuse", "2026-12-02T01:00:00Z")).toBe(s);
    expect(toFilter(s).reported.has("post:post-band-collab")).toBe(true);
  });

  it("대상 형식: 정해진 모양만", () => {
    expect(isReportTarget("chat:demo-band-live:m1")).toBe(true);
    expect(isReportTarget("comment:post-band-collab:c1")).toBe(true);
    expect(isReportTarget("post:../../etc")).toBe(false);
    expect(isReportTarget("user:someone")).toBe(false);
  });

  it("쿠키: 깨진 값·잘못된 항목은 버린다", () => {
    expect(parseSafetyStore("{oops")).toEqual({});
    const store = parseSafetyStore(
      JSON.stringify({ student: { blocked: ["밤산책", 3, ""], reports: [{ target: "post:x", reason: "spam", at: "t" }, { target: "evil", reason: "spam", at: "t" }] } }),
    );
    expect(store.student).toEqual({ blocked: ["밤산책"], reports: [{ target: "post:x", reason: "spam", at: "t" }] });
  });

  it("대상 확인: 작성자와 돌아갈 화면은 대상에서 찾는다", () => {
    expect(resolveTarget("chat:demo-band-live:m5", NOW)).toMatchObject({ author: "밤산책", backHref: "/events/demo-band-live/chat" });
    expect(resolveTarget("comment:post-band-collab:c1", NOW)).toMatchObject({ author: "영상덕후", backHref: "/community/post-band-collab" });
    expect(resolveTarget("chat:demo-band-live:m4", NOW)).toBeNull(); // 삭제된 메시지
    expect(resolveTarget("post:nope", NOW)).toBeNull();
  });
});
