// 시연용 '다녀왔어요' 자기 기록(쿠키) — 순수 함수. 연동 후에는 event_attendances(user_id, event_id) API로 바꾼다.
// 규칙(PARTICIPANT_API_CONTRACT, 2026-12-03): 실제 종료 처리(ended_at)된 행사에만 새로 표시할 수 있다.
// 신청·저장 여부와 무관하고, 신청했다고 자동 기록하지 않는다. 취소 행사는 새로 표시할 수 없지만,
// 이미 남긴 기록은 본인이 언제든 해제할 수 있다(행사 공개 상태와 별개).
// 쿠키 값: { [시연용 이용자 id]: 행사 id[] }
import { toMs } from "@/lib/shared/event-state/kst";

export const DEMO_ATTENDANCE_COOKIE = "moit_demo_attendance";
export const MAX_ATTENDED = 200;

export type AttendanceStore = Record<string, string[]>;

export function parseAttendanceStore(raw: string | undefined): AttendanceStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: AttendanceStore = {};
    for (const [persona, ids] of Object.entries(value as Record<string, unknown>)) {
      if (!Array.isArray(ids) || persona.length > 40) continue;
      out[persona] = [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length <= 80))].slice(0, MAX_ATTENDED);
    }
    return out;
  } catch {
    return {};
  }
}

type AttendanceEvent = { status: string; ended_at: string | null };

/**
 * 새로 기록할 수 있는 행사: 취소되지 않았고, 주최자가 실제 종료 처리한(ended_at이 지난) 행사. 시작만 한 행사는 안 된다.
 * 종료 뒤 공개 조회에서 빠져 요약(기록 전용)만 남은 행사는 ended_at이 없으므로 서버 상태 `ended`로 본다.
 */
export function canMarkAttended(event: AttendanceEvent, now: number): boolean {
  if (event.status === "canceled") return false;
  const ended = toMs(event.ended_at);
  if (ended === null) return event.status === "ended";
  return ended <= now;
}

/** 이미 남긴 기록을 보여 줄 행사: 지금 기록할 수 있는 행사 + 기록 뒤 취소된 행사(기록은 남고 해제만 가능) */
export function keepsAttendance(event: AttendanceEvent, now: number): boolean {
  return canMarkAttended(event, now) || event.status === "canceled";
}

export function toggleAttended(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, MAX_ATTENDED);
}
