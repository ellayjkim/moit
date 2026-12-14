// 화면 표시용 날짜·금액 문구 (KST).
import { DAY_MS, KST_OFFSET_MS, toKstDate, toMs } from "@/lib/shared/event-state/kst";
import type { EndScheduleType } from "@/lib/shared/eligibility/types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function kstParts(ms: number) {
  const d = new Date(ms + KST_OFFSET_MS);
  return {
    month: String(d.getUTCMonth() + 1).padStart(2, "0"),
    day: String(d.getUTCDate()).padStart(2, "0"),
    weekday: WEEKDAYS[d.getUTCDay()],
    time: d.toISOString().slice(11, 16),
  };
}

/** '12.06(일)' */
export function formatMonthDayWeekday(ms: number): string {
  const p = kstParts(ms);
  return `${p.month}.${p.day}(${p.weekday})`;
}

/** '12.06' */
function formatMonthDay(ms: number): string {
  const p = kstParts(ms);
  return `${p.month}.${p.day}`;
}

/** 목록 카드용 행사 일시 */
export function formatEventSchedule(event: {
  start_at: string | null;
  end_at: string | null;
  end_schedule_type: EndScheduleType;
  time_unknown?: boolean;
}): string {
  const start = toMs(event.start_at);
  if (start === null) return "일시 미정";
  if (event.time_unknown) return formatDateOnlyRange(start, toMs(event.end_at));
  if (event.end_schedule_type === "ongoing") return `${formatMonthDay(start)}부터 상시`;

  const end = toMs(event.end_at);
  if (event.end_schedule_type === "scheduled" && end !== null && end > start) {
    // 종료 시각은 배타적이므로 1ms 앞의 날짜가 마지막 날이다.
    if (toKstDate(start) !== toKstDate(end - 1)) {
      return `${formatMonthDay(start)} – ${formatMonthDay(end - 1)}`;
    }
  }
  return `${formatMonthDayWeekday(start)} ${kstParts(start).time}`;
}

export function formatFee(fee: number | null): string {
  if (fee === null) return "참가비 미정";
  if (fee === 0) return "무료";
  return `${fee.toLocaleString("ko-KR")}원`;
}

/** 신청 마감 문구. 날짜만 있는 마감은 '12.05(토)까지' (저장값은 다음 날 00:00) */
export function formatDeadline(deadlineIso: string, dateOnly: boolean): string {
  const ms = toMs(deadlineIso);
  if (ms === null) return "";
  if (dateOnly) return `${formatMonthDayWeekday(ms - 1)}까지`;
  return `${formatMonthDayWeekday(ms)} ${kstParts(ms).time} 마감`;
}

/** 마감까지 남은 날 (KST 날짜 기준). 오늘 마감이면 0 */
export function daysUntil(targetMs: number, now: number, dateOnly = false): number {
  const target = dateOnly ? targetMs - 1 : targetMs;
  const a = Date.parse(`${toKstDate(now)}T00:00:00+09:00`);
  const b = Date.parse(`${toKstDate(target)}T00:00:00+09:00`);
  return Math.round((b - a) / DAY_MS);
}

export function formatDday(days: number): string {
  return days <= 0 ? "D-DAY" : `D-${days}`;
}

/** '2026.12.05(토) 18:00' */
export function formatFullDateTime(ms: number): string {
  const p = kstParts(ms);
  const year = new Date(ms + KST_OFFSET_MS).getUTCFullYear();
  return `${year}.${p.month}.${p.day}(${p.weekday}) ${p.time}`;
}

/** '18:00' */
export function formatTime(ms: number): string {
  return kstParts(ms).time;
}

/** 'MM.DD(요) HH:mm' */
export function formatMonthDayWeekdayTime(ms: number): string {
  return `${formatMonthDayWeekday(ms)} ${kstParts(ms).time}`;
}

/** 상세 화면용 행사 일시 */
export function formatEventScheduleFull(event: {
  start_at: string | null;
  end_at: string | null;
  end_schedule_type: EndScheduleType;
  time_unknown?: boolean;
}): string {
  const start = toMs(event.start_at);
  if (start === null) return "일시가 확인되지 않았어요";
  if (event.time_unknown) {
    const year = new Date(start + KST_OFFSET_MS).getUTCFullYear();
    return `${year}.${formatDateOnlyRange(start, toMs(event.end_at))} · 시간 확인 필요`;
  }
  const startText = formatFullDateTime(start);
  if (event.end_schedule_type === "ongoing") return `${startText}부터 상시 운영`;
  if (event.end_schedule_type === "undecided") return `${startText} – 종료 미정`;

  const end = toMs(event.end_at);
  if (end === null || end <= start) return `${startText} – 종료 시각 확인 필요`;
  if (toKstDate(start) === toKstDate(end - 1)) return `${startText} – ${formatTime(end)}`;
  return `${startText} – ${formatMonthDayWeekdayTime(end)}`;
}

/** 시각을 모르는 행사(날짜만): '12.04(금)' 또는 '12.07(월) – 12.12(토)'. end는 배타적 경계 */
function formatDateOnlyRange(start: number, end: number | null): string {
  const last = end !== null && end > start ? end - 1 : start;
  return toKstDate(start) === toKstDate(last)
    ? formatMonthDayWeekday(start)
    : `${formatMonthDayWeekday(start)} – ${formatMonthDayWeekday(last)}`;
}
