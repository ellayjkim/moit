// 번개팟 데이터 로드 (서버 컴포넌트에서만 호출). 연동 후에는 Codex 메시지 조회·Realtime 구독으로 바꾼다.
import { connection } from "next/server";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { isLiveData, PAUSED_TEXT } from "@/lib/participant/api/live-mode";
import { buildChatPreview, buildChatView } from "./build-chat";
import { getMySafetyFilter } from "@/lib/participant/safety/safety";
import type { SafetyFilter } from "@/lib/participant/safety/store";
import type { ChatMessage } from "./demo-messages";
import { getChatMessages } from "./source";

/** 차단한 사용자의 메시지는 빼고, 내가 신고한 메시지는 나에게만 가린다 */
export function applySafety(eventId: string, messages: readonly ChatMessage[], filter: SafetyFilter) {
  const shown = messages.filter((m) => !filter.blocked.has(m.author));
  return {
    messages: shown.map((m) => (filter.reported.has(`chat:${eventId}:${m.id}`) ? { ...m, reported_by_me: true } : m)),
    blockedCount: messages.length - shown.length,
  };
}

export async function loadChat(eventId: string) {
  await connection();
  const now = Date.now();
  // 취소·종료 행사의 방도 보관 기간 동안 읽을 수 있어야 하므로 내 기록용 조회(종료·취소 포함)를 쓴다.
  const [events, persona, filter, all] = await Promise.all([
    getMyRecordEvents(now),
    getDemoPersona(),
    getMySafetyFilter(),
    getChatMessages(eventId, now),
  ]);
  const event = events.find((e) => e.id === eventId);
  if (!event) return null;
  const { messages, blockedCount } = applySafety(eventId, all, filter);
  const built = buildChatView(event, persona.viewer, messages, now, persona.viewer ? persona.id : null);
  // 운영 데이터: 메시지 서버 API 전이라 입력 대신 '준비 중' (읽기 전용 등 기존 안내가 있으면 그것을 둔다)
  const view = built && isLiveData() && built.loggedIn && built.inputNotice === null ? { ...built, inputNotice: PAUSED_TEXT.chat } : built;
  return view ? { view, nickname: persona.nickname, blockedCount: view.loggedIn ? blockedCount : 0 } : null;
}

export async function loadChatPreview(eventId: string) {
  await connection();
  return buildChatPreview(await getChatMessages(eventId, Date.now()));
}
