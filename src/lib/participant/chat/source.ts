// 번개팟 메시지 조회 (서버 전용). 기본 시연 메시지 + 이 브라우저에서 보낸 메시지(쿠키).
// 연동 후에는 Codex 메시지 조회·Realtime 구독으로 바꾼다.
import { readChunkedCookie, writeChunkedCookie } from "@/lib/participant/demo/chunked-cookie-server";
import { buildDemoMessages, type ChatMessage } from "./demo-messages";
import { CHAT_COOKIE_CHUNKS, DEMO_CHAT_COOKIE, encodeChatStore, mergeChat, sanitizeChatStore, type ChatStore } from "./store";

export async function getChatStore(): Promise<ChatStore> {
  return sanitizeChatStore(await readChunkedCookie(DEMO_CHAT_COOKIE, CHAT_COOKIE_CHUNKS));
}

/** Server Action 안에서만 부른다 (쿠키 쓰기) */
export async function writeChatStore(next: ChatStore): Promise<ChatStore> {
  const { chunks, store } = encodeChatStore(next);
  await writeChunkedCookie(DEMO_CHAT_COOKIE, chunks);
  return store;
}

export async function getChatMessages(eventId: string, now: number): Promise<ChatMessage[]> {
  return mergeChat(buildDemoMessages(eventId, now), await getChatStore(), eventId);
}
