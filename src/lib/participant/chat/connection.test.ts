import { describe, expect, it } from "vitest";
import { canSend, connectionNotice, onOffline, onOnline, onRefreshed, type ChatConnection } from "./connection";

const fmt = (ms: number) => `T${ms}`;

describe("번개팟 연결 상태", () => {
  it("끊김 → 다시 연결 중 → 다시 연결됨", () => {
    let s: ChatConnection = { kind: "live" };
    expect(connectionNotice(s, fmt)).toBeNull();
    s = onOffline(s, 100);
    expect(connectionNotice(s, fmt)).toMatchObject({ tone: "warning" });
    expect(connectionNotice(s, fmt)?.text).toContain("T100까지의 대화");
    expect(canSend(s)).toBe(false);
    expect(onOffline(s, 500)).toEqual({ kind: "offline", since: 100 }); // 처음 끊긴 시각 유지
    s = onOnline(s);
    expect(s.kind).toBe("reconnecting");
    expect(canSend(s)).toBe(false);
    s = onRefreshed(s);
    expect(connectionNotice(s, fmt)).toEqual({ tone: "ok", text: "다시 연결됐어요." });
    expect(canSend(s)).toBe(true);
  });

  it("평소 새로고침·온라인 이벤트는 상태를 바꾸지 않는다", () => {
    const live: ChatConnection = { kind: "live" };
    expect(onOnline(live)).toBe(live);
    expect(onRefreshed(live)).toBe(live);
  });
});
