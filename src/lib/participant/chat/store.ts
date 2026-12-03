// 시연용 번개팟 메시지 저장 (쿠키, 순수 함수). 연동 후에는 GET/POST /api/shared/events/:id/messages와 Realtime으로 바꾼다.
// 같은 브라우저에서 시연용 이용자를 바꿔도 서로의 메시지가 보이도록 하나의 목록에 둔다.
// 삭제는 지우지 않고 '작성자가 삭제한 메시지예요'로 남긴다(기존 대화방 규칙과 같음).
import { packWithin, unpackChunks } from "@/lib/participant/demo/chunked-cookie";
import { MESSAGE_MAX_LENGTH } from "./build-chat";
import type { ChatMessage } from "./demo-messages";

export const DEMO_CHAT_COOKIE = "moit_demo_chat";
/** 요청 헤더 한도(커뮤니티 등 다른 시연 쿠키 포함)를 생각해 1조각(약 3.6KB)까지 */
export const CHAT_COOKIE_CHUNKS = 1;
export const MAX_STORED_MESSAGES = 60;

export interface StoredMessage {
  id: string;
  event: string;
  persona: string;
  author: string;
  verified: boolean;
  body: string;
  created_at: string;
  deleted?: true;
}

export interface ChatStore {
  messages: StoredMessage[];
}

const MESSAGE_ID = /^u[a-z0-9]{4,30}$/;
const EVENT_ID = /^[a-z0-9-]{1,80}$/;
const PERSONA = /^[a-z0-9-]{1,40}$/;
const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function sanitizeMessage(v: unknown): StoredMessage | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  const deleted = m.deleted === true;
  if (
    !str(m.id, 40) || !MESSAGE_ID.test(m.id) ||
    !str(m.event, 80) || !EVENT_ID.test(m.event) ||
    !str(m.persona, 40) || !PERSONA.test(m.persona) ||
    !str(m.author, 20) || !m.author ||
    !str(m.body, MESSAGE_MAX_LENGTH) || (!deleted && !m.body.trim()) ||
    !str(m.created_at, 40) || Number.isNaN(Date.parse(m.created_at))
  ) {
    return null;
  }
  return {
    id: m.id,
    event: m.event,
    persona: m.persona,
    author: m.author,
    verified: m.verified === true,
    body: deleted ? "" : m.body,
    created_at: m.created_at,
    ...(deleted ? { deleted: true as const } : {}),
  };
}

export function sanitizeChatStore(value: unknown): ChatStore {
  if (!value || typeof value !== "object" || !Array.isArray((value as { messages?: unknown }).messages)) return { messages: [] };
  const seen = new Set<string>();
  const messages = ((value as { messages: unknown[] }).messages)
    .map(sanitizeMessage)
    .filter((m): m is StoredMessage => m !== null && !seen.has(m.id) && (seen.add(m.id), true));
  return { messages };
}

export function decodeChatStore(chunks: ReadonlyArray<string | undefined>): ChatStore {
  return sanitizeChatStore(unpackChunks(chunks));
}

const byNewest = (a: StoredMessage, b: StoredMessage) => Date.parse(b.created_at) - Date.parse(a.created_at);

/** 개수·용량 한도를 넘으면 가장 오래된 메시지부터 뺀다 */
export function encodeChatStore(store: ChatStore): { chunks: string[]; store: ChatStore } {
  const start = { messages: [...store.messages].sort(byNewest).slice(0, MAX_STORED_MESSAGES) };
  const { chunks, value } = packWithin(start, CHAT_COOKIE_CHUNKS, ({ messages }) =>
    messages.length === 0 ? null : { messages: messages.slice(0, -1) },
  );
  return { chunks, store: value ?? { messages: [] } };
}

export function addMessage(store: ChatStore, message: StoredMessage): ChatStore {
  return { messages: [message, ...store.messages.filter((m) => m.id !== message.id)] };
}

/** 내가 보낸 메시지만 '삭제됨'으로 바꾼다 (본문은 지운다) */
export function deleteMessage(store: ChatStore, messageId: string, persona: string): ChatStore {
  return {
    messages: store.messages.map((m) => (m.id === messageId && m.persona === persona ? { ...m, body: "", deleted: true as const } : m)),
  };
}

/** 행사의 기본 시연 메시지에 저장한 메시지를 더한다 (정렬은 화면 뷰 모델이 한다) */
export function mergeChat(base: readonly ChatMessage[], store: ChatStore, eventId: string): ChatMessage[] {
  return [
    ...base,
    ...store.messages
      .filter((m) => m.event === eventId)
      .map((m) => ({
        id: m.id,
        author: m.author,
        verified_student: m.verified,
        body: m.body,
        created_at: m.created_at,
        ...(m.deleted ? { deleted: true } : {}),
        persona_id: m.persona,
      })),
  ];
}
