// 시연용 '다녀왔어요' 자기 기록(쿠키) — 순수 함수. 연동 후에는 event_attendances(user_id, event_id) API로 바꾼다.
// 규칙(CONTRACT_REVIEW round2 ④): 행사 시작 이후에만 본인이 표시, 신청 여부와 무관, 신청했다고 자동 기록하지 않는다.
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

/** 기록할 수 있는 행사: 시작 시각이 있고 이미 시작했으며 취소되지 않은 행사 */
export function canMarkAttended(event: { start_at: string | null; status: string }, now: number): boolean {
  const start = toMs(event.start_at);
  return event.status !== "canceled" && start !== null && start <= now;
}

export function toggleAttended(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, MAX_ATTENDED);
}
