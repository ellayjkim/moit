// 번개팟 데이터 로드 (서버 컴포넌트에서만 호출). 운영은 Codex 메시지 조회(서버가 차단·신고·쓰기 가능 여부를 판단).
import { connection } from "next/server";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { loadLiveChat } from "@/lib/participant/api/live-p2";
import { LIVE_ME } from "@/lib/participant/api/p2-map";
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

/** 서버가 읽기 전용이라고 한 이유 → 입력창 대신 보일 안내 */
const READ_ONLY_TEXT = {
  canceled: "행사가 취소되어 더 이상 메시지를 쓸 수 없어요",
  scheduled_end_unconfirmed: "예정 종료 시간이 지나 주최자가 종료를 확인할 때까지 새 메시지를 쓸 수 없어요",
  ended: "행사가 끝나고 24시간이 지나 읽기만 할 수 있어요",
} as const;

async function loadLiveChatView(eventId: string) {
  const now = Date.now();
  const [events, persona, live] = await Promise.all([getMyRecordEvents(now), getDemoPersona(), loadLiveChat(eventId)]);
  const event = events.find((e) => e.id === eventId);
  if (!event) return null;
  const built = buildChatView(event, persona.viewer, live.messages, now, LIVE_ME);
  if (!built) return null;
  // 쓰기 가능 여부는 서버 판단이 우선이다. 로그인했는데 읽지 못하면(가입 미완료 등) 쓰기도 막는다.
  const serverNotice = !built.loggedIn
    ? built.inputNotice
    : live.access === null
      ? "가입을 마치면 대화를 읽고 쓸 수 있어요"
      : live.access.state === "read_only"
        ? READ_ONLY_TEXT[live.access.reason ?? "ended"]
        : null;
  return { view: { ...built, inputNotice: serverNotice }, nickname: persona.nickname, blockedCount: 0 };
}

export async function loadChat(eventId: string) {
  await connection();
  if (isLiveData()) return loadLiveChatView(eventId);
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
  const view = buildChatView(event, persona.viewer, messages, now, persona.viewer ? persona.id : null);
  return view ? { view, nickname: persona.nickname, blockedCount: view.loggedIn ? blockedCount : 0 } : null;
}

export async function loadChatPreview(eventId: string) {
  await connection();
  return buildChatPreview(await getChatMessages(eventId, Date.now()));
}
