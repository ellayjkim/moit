// 번개팟 연결 상태 표시 (UI_GUIDE 6장: 연결 끊김/재연결 표시). 순수 함수 — 클라이언트에서도 쓴다.
// 시연은 주기적 새로고침, 연동 후에는 Realtime 채널 상태(SUBSCRIBED/CLOSED/CHANNEL_ERROR)를 같은 상태로 옮긴다.
// 새로고침마다 서버가 전체 목록을 다시 그리므로 끊긴 사이 메시지는 빠지거나 겹치지 않고 복원된다.

export type ChatConnection =
  | { kind: "live" }
  | { kind: "offline"; since: number }
  | { kind: "reconnecting" }
  | { kind: "reconnected" };

/** '다시 연결됐어요'를 보여 주는 시간 */
export const RECONNECTED_NOTICE_MS = 3_000;

export function onOffline(state: ChatConnection, now: number): ChatConnection {
  return state.kind === "offline" ? state : { kind: "offline", since: now };
}

/** 다시 온라인 → 새 메시지를 불러오는 동안 '다시 연결하는 중' */
export function onOnline(state: ChatConnection): ChatConnection {
  return state.kind === "offline" ? { kind: "reconnecting" } : state;
}

/** 다시 불러오기가 끝났을 때. 안내는 RECONNECTED_NOTICE_MS 뒤 live로 돌린다 */
export function onRefreshed(state: ChatConnection): ChatConnection {
  return state.kind === "reconnecting" ? { kind: "reconnected" } : state;
}

export interface ConnectionNotice {
  tone: "warning" | "info" | "ok";
  text: string;
}

/** 화면 안내. 정상 연결이면 null */
export function connectionNotice(state: ChatConnection, formatTime: (ms: number) => string): ConnectionNotice | null {
  switch (state.kind) {
    case "live":
      return null;
    case "offline":
      return { tone: "warning", text: `연결이 끊겼어요 · ${formatTime(state.since)}까지의 대화예요. 다시 연결되면 빠진 메시지를 불러와요.` };
    case "reconnecting":
      return { tone: "info", text: "다시 연결하는 중… 빠진 메시지를 불러오고 있어요." };
    case "reconnected":
      return { tone: "ok", text: "다시 연결됐어요." };
  }
}

/** 보낼 수 있는지 (끊긴 동안·다시 연결하는 중에는 막고 입력은 남긴다) */
export function canSend(state: ChatConnection): boolean {
  return state.kind === "live" || state.kind === "reconnected";
}
