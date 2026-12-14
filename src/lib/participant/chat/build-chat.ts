// 번개팟 뷰 모델. 메시지는 문자열로만 렌더한다(HTML 해석 안 함).
import { toKstDate, toMs, KST_OFFSET_MS } from "@/lib/shared/event-state/kst";
import type { Viewer } from "@/lib/shared/eligibility";
import { judgeEvent } from "@/lib/participant/events/judge";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import { formatMonthDayWeekday } from "@/lib/participant/format";
import { getChatState, type ChatState } from "./chat-state";
import type { ChatMessage } from "./demo-messages";

export const MESSAGE_MAX_LENGTH = 500;

export interface ChatMessageView {
  id: string;
  author: string;
  verifiedStudent: boolean;
  /** 삭제·숨김이면 null (안내 문구로 대신 표시) */
  body: string | null;
  placeholder: string | null;
  time: string;
  /** 이 브라우저에서 내가 보낸 메시지 (오른쪽 말풍선·삭제) */
  mine: boolean;
}

export interface ChatDayGroup {
  dateLabel: string;
  messages: ChatMessageView[];
}

export interface ChatView {
  eventId: string;
  eventTitle: string;
  eventHref: string | null;
  loggedIn: boolean;
  state: ChatState;
  /** 입력창 대신 보여 줄 안내 (쓰기 가능하면 null) */
  inputNotice: string | null;
  days: ChatDayGroup[];
  messageCount: number;
}

/**
 * 숨김(주류 기준 미충족)·보관 기간이 지난 방은 null(404).
 * 비로그인은 메시지를 보여 주지 않는다(로그인 사용자만 읽기·쓰기).
 */
export function buildChatView(
  event: ParticipantEvent,
  viewer: Viewer | null,
  messages: readonly ChatMessage[],
  now: number,
  /** 지금 시연용 이용자 id (내 메시지 구분). 없으면 null */
  me: string | null = null,
): ChatView | null {
  const state = getChatState(event, now);
  if (state.kind === "unavailable") return null;
  const judged = judgeEvent(event, viewer, now);
  if (judged.hidden) return null;

  const loggedIn = viewer !== null;
  const visible = loggedIn ? [...messages].sort((a, b) => (toMs(a.created_at) ?? 0) - (toMs(b.created_at) ?? 0)) : [];

  const days: ChatDayGroup[] = [];
  for (const m of visible) {
    const ms = toMs(m.created_at) ?? now;
    const label = `${toKstDate(ms).slice(0, 4)}년 ${formatMonthDayWeekday(ms).replace(".", "월 ").replace("(", "일 (")}`;
    if (days.at(-1)?.dateLabel !== label) days.push({ dateLabel: label, messages: [] });
    days.at(-1)!.messages.push({
      id: m.id,
      author: m.author,
      verifiedStudent: m.verified_student,
      body: m.deleted || m.hidden || m.reported_by_me ? null : m.body,
      placeholder: m.deleted
        ? "작성자가 삭제한 메시지예요"
        : m.hidden
          ? "신고로 숨겨진 메시지예요"
          : m.reported_by_me
            ? "신고한 메시지예요. 운영자가 확인할게요"
            : null,
      time: new Date(ms + KST_OFFSET_MS).toISOString().slice(11, 16),
      mine: me !== null && m.persona_id === me,
    });
  }

  const inputNotice = !loggedIn
    ? "로그인하면 대화를 읽고 쓸 수 있어요"
    : state.kind === "read_only"
      ? state.reason === "canceled"
        ? "행사가 취소되어 더 이상 메시지를 쓸 수 없어요"
        : state.reason === "awaiting_end"
          ? "예정 종료 시간이 지나 주최자가 종료를 확인할 때까지 새 메시지를 쓸 수 없어요"
          : "행사가 끝나고 24시간이 지나 읽기만 할 수 있어요"
      : null;

  return {
    eventId: event.id,
    eventTitle: event.title,
    eventHref: event.status === "canceled" || judged.application === null ? null : `/events/${event.id}`,
    loggedIn,
    state,
    inputNotice,
    days,
    messageCount: messages.filter((m) => !m.deleted && !m.hidden).length,
  };
}

/** 행사 상세의 번개팟 카드용 미리보기 */
export function buildChatPreview(messages: readonly ChatMessage[]) {
  const shown = messages.filter((m) => !m.deleted && !m.hidden);
  const last = shown.at(-1);
  return { count: shown.length, last: last ? { author: last.author, body: last.body } : null };
}

export function validateMessage(text: string): string | null {
  const t = text.trim();
  if (!t) return "메시지를 입력해 주세요.";
  if (t.length > MESSAGE_MAX_LENGTH) return `메시지는 ${MESSAGE_MAX_LENGTH}자까지 쓸 수 있어요.`;
  return null;
}
