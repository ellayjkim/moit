import { describe, expect, it } from "vitest";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { findPersona } from "@/lib/participant/demo/personas";
import { buildChatView } from "./build-chat";
import { buildDemoMessages } from "./demo-messages";
import { addMessage, decodeChatStore, deleteMessage, encodeChatStore, MAX_STORED_MESSAGES, mergeChat, type StoredMessage } from "./store";

const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const msg = (id: string, minutes = 0, extra: Partial<StoredMessage> = {}): StoredMessage => ({
  id: `u${id}`,
  event: "demo-band-live",
  persona: "student",
  author: "모잇러",
  verified: false,
  body: "저도 혼자 가요! 같이 봐요",
  created_at: iso(minutes),
  ...extra,
});

describe("시연용 번개팟 메시지 저장", () => {
  it("쿠키로 담았다가 그대로 되돌리고, 형식이 틀린 항목은 버린다", () => {
    const store = addMessage({ messages: [] }, msg("aaaa"));
    expect(decodeChatStore(encodeChatStore(store).chunks)).toEqual(store);
    expect(decodeChatStore(["!!"])).toEqual({ messages: [] });
    const bad = encodeChatStore({ messages: [msg("bbbb", 0, { event: "../x" }), msg("cccc", 0, { body: "   " }), msg("dddd", 0, { body: "가".repeat(501) })] });
    expect(decodeChatStore(bad.chunks)).toEqual({ messages: [] });
  });

  it("개수·용량을 넘으면 오래된 메시지부터 빼고, 최신 메시지는 남긴다", () => {
    let seed = 3;
    const noise = () =>
      Array.from({ length: 200 }, () => {
        seed = (seed * 1103515245 + 12345) % 2 ** 31;
        return String.fromCharCode(0xac00 + (seed % 11172));
      }).join("");
    let store = { messages: [] as StoredMessage[] };
    for (let i = 0; i < MAX_STORED_MESSAGES + 5; i++) store = addMessage(store, msg(`m${String(i).padStart(3, "0")}`, i, { body: noise() }));
    const { chunks, store: kept } = encodeChatStore(store);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].length).toBeLessThanOrEqual(3600);
    expect(kept.messages[0].id).toBe(`um${String(MAX_STORED_MESSAGES + 4).padStart(3, "0")}`);
    expect(kept.messages.length).toBeLessThan(store.messages.length);
  });

  it("내 메시지만 삭제되고, 삭제하면 본문 없이 '작성자가 삭제한 메시지'로 남는다", () => {
    const store = addMessage({ messages: [] }, msg("aaaa"));
    expect(deleteMessage(store, "uaaaa", "yonsei")).toEqual(store);
    const deleted = deleteMessage(store, "uaaaa", "student");
    expect(deleted.messages[0]).toMatchObject({ body: "", deleted: true });
    expect(decodeChatStore(encodeChatStore(deleted).chunks)).toEqual(deleted);
  });

  it("행사의 기본 메시지 뒤에 그 행사 메시지만 붙이고, 내 메시지를 구분한다", () => {
    const store = addMessage(addMessage({ messages: [] }, msg("aaaa", 5)), msg("bbbb", 6, { event: "demo-print-works", persona: "yonsei", author: "독수리" }));
    const merged = mergeChat(buildDemoMessages("demo-band-live", NOW), store, "demo-band-live");
    expect(merged.at(-1)).toMatchObject({ id: "uaaaa", persona_id: "student" });
    expect(merged.some((m) => m.id === "ubbbb")).toBe(false);

    const event = buildMockEvents(NOW).find((e) => e.id === "demo-band-live")!;
    const view = buildChatView(event, findPersona("student").viewer, merged, NOW, "student")!;
    const all = view.days.flatMap((d) => d.messages);
    expect(all.find((m) => m.id === "uaaaa")).toMatchObject({ mine: true, body: "저도 혼자 가요! 같이 봐요" });
    expect(all.find((m) => m.id === "m1")?.mine).toBe(false);
  });
});
