// 개인 캘린더 뷰 모델 (UI_GUIDE 5장: 월간 달력, 참여 예정·저장 표시, 날짜별 목록, 과거 기록).
// 신청·저장이 겹치는 행사는 카드 하나로 합치고, 취소된 행사는 본인 신청 요약만 남긴다.
// '다녀왔어요'(자기 기록, P3): 시작한 행사에만 본인이 표시하고, 신청했다고 자동 기록하지 않는다.
import { DAY_MS, KST_OFFSET_MS, parseDate, toKstDate, toMs } from "@/lib/shared/event-state/kst";
import { getEventTimingState } from "@/lib/shared/event-state/timing";
import type { Viewer } from "@/lib/shared/eligibility";
import { judgeEvent } from "@/lib/participant/events/judge";
import { regionLabel } from "@/lib/participant/codes";
import type { ApplicationStatus, DemoPersona } from "@/lib/participant/demo/personas";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import { daysUntil, formatDday, formatMonthDayWeekday } from "@/lib/participant/format";
import { canMarkAttended, keepsAttendance } from "@/lib/participant/attendance/store";

export type DayMark = "going" | "attended" | "saved" | "canceled" | "deadline";

export interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  isSunday: boolean;
  marks: DayMark[];
  href: string;
}

export interface CalendarCard {
  eventId: string;
  title: string;
  href: string | null;
  badges: { label: string; tone: "going" | "attended" | "saved" | "neutral" | "deadline" | "canceled" }[];
  meta: string;
  note: string | null;
  tone: "normal" | "past" | "canceled";
  /** '다녀왔어요' 버튼: 시작 전·취소 행사는 null */
  attendance: "attended" | "not_attended" | null;
}

export type CalendarView =
  | { kind: "anon" }
  | {
      kind: "member";
      monthLabel: string;
      prevHref: string;
      nextHref: string;
      todayHref: string;
      weeks: CalendarCell[][];
      selectedLabel: string;
      cards: CalendarCard[];
      monthCount: number;
    };

const APP_LABEL: Record<ApplicationStatus, string> = {
  submitted: "승인 대기",
  accepted: "신청 승인",
  rejected: "신청 거절",
  canceled: "신청 취소",
};

interface Entry {
  event: ParticipantEvent;
  application: ApplicationStatus | null;
  saved: boolean;
  attended: boolean;
  /** 행사가 걸친 KST 날짜들 */
  days: string[];
  deadlineDay: string | null;
  ended: boolean;
  canceled: boolean;
}

/** 'YYYY-MM' / 'YYYY-MM-DD' 쿼리 해석. 잘못된 값은 오늘 기준. */
export function parseCalendarQuery(sp: Record<string, string | string[] | undefined>, now: number) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const today = toKstDate(now);
  const date = parseDate(first(sp.date)) ? first(sp.date)! : null;
  const monthRaw = first(sp.month);
  const month = monthRaw && /^\d{4}-\d{2}$/.test(monthRaw) && parseDate(`${monthRaw}-01`) ? monthRaw : null;
  const resolvedMonth = month ?? (date ? date.slice(0, 7) : today.slice(0, 7));
  const resolvedDate = date && date.startsWith(resolvedMonth) ? date : resolvedMonth === today.slice(0, 7) ? today : `${resolvedMonth}-01`;
  return { month: resolvedMonth, date: resolvedDate };
}

export function calendarHref(month: string, date?: string): string {
  return date ? `/calendar?month=${month}&date=${date}` : `/calendar?month=${month}`;
}

export function buildCalendarView(
  persona: DemoPersona,
  events: readonly ParticipantEvent[],
  query: { month: string; date: string },
  now: number,
  /** 저장한 행사 id (기본: 시연용 이용자의 기본 저장 목록) */
  savedIds: readonly string[] = persona.saved_event_ids ?? [],
  /** '다녀왔어요'로 표시한 행사 id */
  attendedIds: readonly string[] = [],
): CalendarView {
  const viewer = persona.viewer;
  if (!viewer) return { kind: "anon" };

  const entries = collectEntries(persona, viewer, events, now, savedIds, attendedIds);
  const today = toKstDate(now);

  // 날짜별 표시
  const marks = new Map<string, Set<DayMark>>();
  const mark = (d: string, m: DayMark) => {
    if (!marks.has(d)) marks.set(d, new Set());
    marks.get(d)!.add(m);
  };
  for (const e of entries) {
    for (const d of e.days) {
      if (e.canceled) mark(d, "canceled");
      else if (e.attended) mark(d, "attended");
      else if (isGoing(e)) mark(d, "going");
      if (e.saved && !e.canceled) mark(d, "saved");
    }
    if (e.deadlineDay) mark(e.deadlineDay, "deadline");
  }

  // 달력 칸 (일요일 시작, 6주 이하)
  const [y, m] = query.month.split("-").map(Number);
  const firstMs = Date.UTC(y, m - 1, 1);
  const startOffset = new Date(firstMs).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(firstMs + (i - startOffset) * DAY_MS);
    const date = d.toISOString().slice(0, 10);
    const order: DayMark[] = ["going", "attended", "saved", "canceled", "deadline"];
    cells.push({
      date,
      day: d.getUTCDate(),
      inMonth: date.startsWith(query.month),
      isToday: date === today,
      isSelected: date === query.date,
      isSunday: d.getUTCDay() === 0,
      marks: order.filter((k) => marks.get(date)?.has(k)),
      href: calendarHref(date.slice(0, 7), date),
    });
  }
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  // 선택한 날짜의 카드
  const cards = entries
    .filter((e) => e.days.includes(query.date) || e.deadlineDay === query.date)
    .sort((a, b) => (toMs(a.event.start_at) ?? 0) - (toMs(b.event.start_at) ?? 0))
    .map((e) => toCard(e, query.date, now));

  const monthCount = entries.filter((e) => e.days.some((d) => d.startsWith(query.month))).length;
  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
    return calendarHref(d);
  };
  const selectedMs = Date.parse(`${query.date}T12:00:00+09:00`);

  return {
    kind: "member",
    monthLabel: `${y}. ${String(m).padStart(2, "0")}`,
    prevHref: shift(-1),
    nextHref: shift(1),
    todayHref: calendarHref(today.slice(0, 7), today),
    weeks,
    selectedLabel: formatMonthDayWeekday(selectedMs).replace("(", " ("),
    cards,
    monthCount,
  };
}

function collectEntries(
  persona: DemoPersona,
  viewer: Viewer,
  events: readonly ParticipantEvent[],
  now: number,
  savedIds: readonly string[],
  attendedIds: readonly string[],
): Entry[] {
  const apps = new Map((persona.applications ?? []).map((a) => [a.event_id, a.status]));
  const saved = new Set(savedIds);
  const ids = new Set([...apps.keys(), ...saved, ...attendedIds]);

  return [...ids].flatMap((id) => {
    const event = events.find((e) => e.id === id);
    if (!event) return [];
    const timing = getEventTimingState(event, now);
    const canceled = event.status === "canceled";
    // 주류 기준 미충족(숨김) 행사는 저장 목록에서도 보여 주지 않는다. 내 신청 기록은 남긴다.
    const attended = attendedIds.includes(id) && keepsAttendance(event, now);
    if (!apps.has(id) && !attended && judgeEvent(event, viewer, now).hidden) return [];
    const days = eventDays(event);
    const isSaved = saved.has(id);
    const application = apps.get(id) ?? null;
    // 저장한 행사의 신청 마감일 (접수 중이고 아직 신청하지 않은 경우)
    let deadlineDay: string | null = null;
    if (isSaved && !application && !timing.closed && event.application_method === "advance" && event.application_deadline) {
      const ms = toMs(event.application_deadline);
      if (ms !== null && ms > now) deadlineDay = toKstDate(event.application_deadline_is_date_only ? ms - 1 : ms);
    }
    return [{ event, application, saved: isSaved, attended, days, deadlineDay, ended: timing.closed && !canceled, canceled }];
  });
}

/** 행사가 걸친 KST 날짜 (반열림 [start, end)). 종료 미정·상시는 시작일만. */
function eventDays(event: ParticipantEvent): string[] {
  const start = toMs(event.start_at);
  if (start === null) return [];
  const end = toMs(event.end_at);
  if (event.end_schedule_type !== "scheduled" || end === null || end <= start) return [toKstDate(start)];
  const days: string[] = [];
  const last = toKstDate(end - 1);
  for (let t = start; ; t += DAY_MS) {
    const d = toKstDate(t);
    days.push(d);
    if (d >= last || days.length > 62) break;
  }
  return days;
}

function isGoing(e: Entry): boolean {
  return e.application === "submitted" || e.application === "accepted";
}

function toCard(e: Entry, date: string, now: number): CalendarCard {
  const badges: CalendarCard["badges"] = [];
  const onDeadlineOnly = e.deadlineDay === date && !e.days.includes(date);
  if (e.canceled) badges.push({ label: "행사 취소됨", tone: "canceled" });
  else if (e.attended) badges.push({ label: "다녀왔어요", tone: "attended" });
  else if (e.ended) badges.push({ label: "지난 행사", tone: "neutral" });
  else if (isGoing(e)) badges.push({ label: "참여 예정", tone: "going" });
  if (e.application) badges.push({ label: APP_LABEL[e.application], tone: "neutral" });
  if (e.saved && !e.canceled) badges.push({ label: "저장함", tone: "saved" });
  if (e.deadlineDay) {
    const ms = Date.parse(`${e.deadlineDay}T12:00:00+09:00`);
    badges.push({ label: `신청 마감 ${formatDday(daysUntil(ms, now))}`, tone: "deadline" });
  }

  const start = toMs(e.event.start_at);
  const end = toMs(e.event.end_at);
  const time =
    start === null
      ? "일시 미정"
      : e.event.time_unknown && !onDeadlineOnly
        ? "시간 확인 필요"
      : onDeadlineOnly
        ? `행사 ${formatMonthDayWeekday(start)}`
        : end !== null && e.event.end_schedule_type === "scheduled" && toKstDate(start) === toKstDate(end - 1)
          ? `${hhmm(start)} – ${hhmm(end)}`
          : `${formatMonthDayWeekday(start)}부터`;
  const meta = [time, regionLabel(e.event.region_code)].filter(Boolean).join(" · ");

  return {
    eventId: e.event.id,
    title: e.event.title,
    href: e.canceled || e.ended || e.event.record_only ? null : `/events/${e.event.id}`,
    badges,
    meta,
    note: e.canceled
      ? "주최자가 행사를 취소했어요 · 내 신청 요약은 남아 있어요"
      : onDeadlineOnly
        ? "오늘이 신청 마감일이에요"
        : null,
    tone: e.canceled ? "canceled" : e.ended ? "past" : "normal",
    attendance: e.attended ? "attended" : canMarkAttended(e.event, now) ? "not_attended" : null,
  };
}

function hhmm(ms: number): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(11, 16);
}
