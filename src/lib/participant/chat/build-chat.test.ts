import { describe, expect, it } from "vitest";
import { buildCanceledDemoEvent, buildMockEvents } from "@/lib/participant/events/mock-events";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import { NOW, uBorn, VIEWERS } from "@/lib/shared/eligibility/test-fixtures";
import { buildChatPreview, buildChatView, validateMessage } from "./build-chat";
import { getChatState } from "./chat-state";
import { buildDemoMessages } from "./demo-messages";

const events = [...buildMockEvents(NOW), buildCanceledDemoEvent(NOW)];
const byId = (id: string) => events.find((e) => e.id === id)!;
const H = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

describe("getChatState (번개팟 이용 상태)", () => {
  type S = Pick<ParticipantEvent, "status" | "ended_at" | "end_at" | "end_schedule_type">;
  const base: S = { status: "active", ended_at: null, end_at: iso(NOW + 2 * H), end_schedule_type: "scheduled" };
  it("실제 종료 기록이 없고 예정 종료 전이면 열림, 종료 미정·상시 운영도 열림", () => {
    expect(getChatState(base, NOW)).toEqual({ kind: "open" });
    expect(getChatState({ ...base, end_at: null, end_schedule_type: "undecided" }, NOW)).toEqual({ kind: "open" });
    expect(getChatState({ ...base, end_at: null, end_schedule_type: "ongoing" }, NOW)).toEqual({ kind: "open" });
  });
  it("예정 종료가 지났는데 실제 종료가 기록되지 않으면 신규 쓰기 제한 (주최자 확인 대기)", () => {
    expect(getChatState({ ...base, end_at: iso(NOW - H) }, NOW)).toEqual({ kind: "read_only", reason: "awaiting_end" });
    expect(getChatState({ ...base, end_at: iso(NOW) }, NOW)).toEqual({ kind: "read_only", reason: "awaiting_end" });
  });
  it("실제 종료 후 24시간까지 쓰기, 그 뒤 30일까지 읽기, 이후 이용 불가", () => {
    expect(getChatState({ ...base, ended_at: iso(NOW - 23 * H) }, NOW)).toEqual({ kind: "open" });
    expect(getChatState({ ...base, ended_at: iso(NOW - 24 * H) }, NOW)).toEqual({ kind: "read_only", reason: "ended" });
    expect(getChatState({ ...base, ended_at: iso(NOW - 29 * 24 * H) }, NOW).kind).toBe("read_only");
    expect(getChatState({ ...base, ended_at: iso(NOW - 30 * 24 * H) }, NOW)).toEqual({ kind: "unavailable" });
  });
  it("주최자가 실제 종료를 기록하면 그 시각부터 24시간 쓰기 가능", () => {
    expect(getChatState({ ...base, end_at: iso(NOW - 3 * H), ended_at: iso(NOW - H) }, NOW)).toEqual({ kind: "open" });
  });
  it("확인 대기 중 입력창 안내", () => {
    const view = buildChatView(
      { ...byId("demo-band-live"), end_at: iso(NOW - H), start_at: iso(NOW - 3 * H) },
      VIEWERS.U,
      [],
      NOW,
    )!;
    expect(view.inputNotice).toBe("예정 종료 시간이 지나 주최자가 종료를 확인할 때까지 새 메시지를 쓸 수 없어요");
  });
  it("취소는 즉시 쓰기 불가", () => {
    expect(getChatState({ ...base, status: "canceled" }, NOW)).toEqual({ kind: "read_only", reason: "canceled" });
  });
});

describe("buildChatView", () => {
  it("로그인 이용자: 날짜별 묶음, 삭제·숨김 메시지는 안내 문구", () => {
    const view = buildChatView(byId("demo-band-live"), VIEWERS.U, buildDemoMessages("demo-band-live", NOW), NOW)!;
    expect(view.state).toEqual({ kind: "open" });
    expect(view.inputNotice).toBeNull();
    expect(view.days.map((d) => d.dateLabel)).toEqual(["2026년 11월 30일 (월)", "2026년 12월 01일 (화)"]);
    const msgs = view.days.flatMap((d) => d.messages);
    expect(msgs.find((m) => m.id === "m4")).toMatchObject({ body: null, placeholder: "작성자가 삭제한 메시지예요" });
    expect(msgs.find((m) => m.id === "m6")).toMatchObject({ body: null, placeholder: "신고로 숨겨진 메시지예요" });
    expect(msgs.find((m) => m.id === "m2")).toMatchObject({ verifiedStudent: true, time: "09:12" });
    expect(view.messageCount).toBe(4);
  });

  it("비로그인은 메시지를 보지 않고 로그인 안내", () => {
    const view = buildChatView(byId("demo-band-live"), null, buildDemoMessages("demo-band-live", NOW), NOW)!;
    expect(view.days).toEqual([]);
    expect(view.inputNotice).toBe("로그인하면 대화를 읽고 쓸 수 있어요");
  });

  it("취소된 행사: 읽기 전용, 상세 링크 없음", () => {
    const view = buildChatView(byId("demo-canceled-boardgame"), VIEWERS.U, buildDemoMessages("demo-canceled-boardgame", NOW), NOW)!;
    expect(view.state).toEqual({ kind: "read_only", reason: "canceled" });
    expect(view.inputNotice).toBe("행사가 취소되어 더 이상 메시지를 쓸 수 없어요");
    expect(view.eventHref).toBeNull();
  });

  it("보관 기간이 지난 방(9월 버스킹)과 주류 기준 미충족 이용자는 접근 불가", () => {
    expect(buildChatView(byId("real-yuldoguk-busking"), VIEWERS.U, [], NOW)).toBeNull();
    expect(buildChatView(byId("demo-engineering-hof"), uBorn("2010-01-01"), [], NOW)).toBeNull();
  });

  it("미리보기·입력 검증", () => {
    expect(buildChatPreview(buildDemoMessages("demo-band-live", NOW))).toEqual({
      count: 4,
      last: { author: "밤산책", body: "혼자 가는데 같이 보실 분 계세요?" },
    });
    expect(buildChatPreview([])).toEqual({ count: 0, last: null });
    expect(validateMessage("  ")).toBe("메시지를 입력해 주세요.");
    expect(validateMessage("a".repeat(501))).toContain("500자");
    expect(validateMessage("안녕하세요")).toBeNull();
  });
});
