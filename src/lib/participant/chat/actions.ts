"use server";

import { redirect } from "next/navigation";
import { newId } from "@/lib/participant/community/store";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { validateMessage } from "./build-chat";
import { loadChat } from "./load-chat";
import { getChatStore, writeChatStore } from "./source";
import { addMessage, deleteMessage } from "./store";

const EVENT_ID = /^[a-z0-9-]{1,80}$/;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const p2 = () => import("@/lib/supabase/p2");

/**
 * 번개팟 메시지 보내기 (Server Action). 시연은 화면과 같은 규칙으로 다시 확인한다:
 * 로그인, 볼 수 있는 행사(주류 기준 미충족 숨김 제외), 쓰기 가능한 상태(취소·종료 후 읽기 전용 제외), 500자.
 * 운영은 Codex sendEventMessage가 같은 규칙을 서버에서 판단한다.
 */
export async function sendChatMessage(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  if (!EVENT_ID.test(eventId)) redirect("/home");
  const body = String(formData.get("body") ?? "");
  if (isLiveData()) {
    // 로그인·권한·읽기 전용·도배 제한은 서버(sendEventMessage)가 판단한다
    if (validateMessage(body) === null) {
      const { sendEventMessage } = await p2();
      const res = await sendEventMessage(eventId, body.trim());
      if ("error" in res) redirect(`/events/${eventId}/chat?error=${res.error.code}`);
    }
    redirect(`/events/${eventId}/chat`);
  }
  const [persona, chat] = await Promise.all([getDemoPersona(), loadChat(eventId)]);
  if (!chat) redirect("/home");
  if (persona.viewer && persona.nickname && chat.view.loggedIn && chat.view.inputNotice === null && validateMessage(body) === null) {
    const now = Date.now();
    await writeChatStore(
      addMessage(await getChatStore(), {
        id: newId(now),
        event: eventId,
        persona: persona.id,
        author: persona.nickname,
        verified: persona.viewer.student_verified,
        body: body.trim(),
        created_at: new Date(now).toISOString(),
      }),
    );
  }
  redirect(`/events/${eventId}/chat`);
}

/** 내 메시지 삭제 → '작성자가 삭제한 메시지예요'로 남는다 */
export async function deleteChatMessage(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const messageId = String(formData.get("messageId") ?? "");
  if (!EVENT_ID.test(eventId)) redirect("/home");
  if (isLiveData()) {
    if (UUID.test(messageId)) {
      const { deleteEventMessage } = await p2();
      const res = await deleteEventMessage(messageId);
      if ("error" in res) redirect(`/events/${eventId}/chat?error=${res.error.code}`);
    }
    redirect(`/events/${eventId}/chat`);
  }
  const persona = await getDemoPersona();
  const store = await getChatStore();
  if (persona.viewer && store.messages.some((m) => m.id === messageId && m.persona === persona.id && m.event === eventId)) {
    await writeChatStore(deleteMessage(store, messageId, persona.id));
  }
  redirect(`/events/${eventId}/chat`);
}
