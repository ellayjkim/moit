// 번개팟 데이터 로드 (서버 컴포넌트에서만 호출). 연동 후에는 Codex 메시지 조회·Realtime 구독으로 바꾼다.
import { connection } from "next/server";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { buildChatPreview, buildChatView } from "./build-chat";
import { buildDemoMessages } from "./demo-messages";

export async function loadChat(eventId: string) {
  await connection();
  const now = Date.now();
  // 취소·종료 행사의 방도 보관 기간 동안 읽을 수 있어야 하므로 내 기록용 조회(종료·취소 포함)를 쓴다.
  const [events, persona] = await Promise.all([getMyRecordEvents(now), getDemoPersona()]);
  const event = events.find((e) => e.id === eventId);
  if (!event) return null;
  const view = buildChatView(event, persona.viewer, buildDemoMessages(eventId, now), now);
  return view ? { view, nickname: persona.nickname } : null;
}

export async function loadChatPreview(eventId: string) {
  await connection();
  return buildChatPreview(buildDemoMessages(eventId, Date.now()));
}
