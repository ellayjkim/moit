// 번개팟 이용 상태 (UI_GUIDE 6장, 회신 1-2·1-3).
// - 행사별 공개 방. 로그인 사용자가 읽고 쓴다. 신청 여부와 무관.
// - 쓰기: 실제 정상 종료 시각(ended_at) + 24시간까지. 보관: ended_at + 30일.
// - 예정 종료(end_at)가 지났는데 실제 종료(ended_at)가 기록되지 않았으면 신규 쓰기를 일시 제한한다
//   (DATA_CONTRACT v1.0, Codex PR #17 검토). 주최자가 종료를 기록하면 그 시각부터 24시간 쓰기.
// - 종료 미정·지속 운영(end_at 없음)은 종료 타이머를 만들지 않는다.
// - 취소: 즉시 쓰기 불가(읽기 전용 안내).
import { toMs } from "@/lib/shared/event-state/kst";
import type { ParticipantEvent } from "@/lib/participant/events/types";

export const WRITE_AFTER_END_MS = 24 * 60 * 60 * 1000;
export const RETAIN_AFTER_END_MS = 30 * 24 * 60 * 60 * 1000;

export type ChatState =
  /** 읽기·쓰기 가능 */
  | { kind: "open" }
  /** 정상 종료 24시간 이후: 읽기만 */
  | { kind: "read_only"; reason: "ended" }
  /** 행사 취소: 읽기만 */
  | { kind: "read_only"; reason: "canceled" }
  /** 예정 종료가 지났는데 실제 종료가 기록되지 않음: 주최자 확인 전까지 읽기만 */
  | { kind: "read_only"; reason: "awaiting_end" }
  /** 보관 기간(30일) 지남 또는 이용 불가 */
  | { kind: "unavailable" };

export function getChatState(
  event: Pick<ParticipantEvent, "status" | "ended_at" | "end_at" | "end_schedule_type">,
  now: number,
): ChatState {
  if (event.status === "canceled") return { kind: "read_only", reason: "canceled" };
  const ended = toMs(event.ended_at);
  if (ended === null) {
    const plannedEnd = event.end_schedule_type === "scheduled" ? toMs(event.end_at) : null;
    if (plannedEnd !== null && plannedEnd <= now) return { kind: "read_only", reason: "awaiting_end" };
    return { kind: "open" };
  }
  if (now >= ended + RETAIN_AFTER_END_MS) return { kind: "unavailable" };
  if (now >= ended + WRITE_AFTER_END_MS) return { kind: "read_only", reason: "ended" };
  return { kind: "open" };
}
