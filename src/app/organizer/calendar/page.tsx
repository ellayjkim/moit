import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { OrganizerFrame, OrganizerError, card, eventLabel } from "@/components/organizer/OrganizerFrame";
import { loadOrganizerOverview } from "@/lib/supabase/g1";
import { createG1Client } from "@/lib/supabase/server";
import { toKstDate } from "@/lib/shared/event-state/kst";

const DAY = 86_400_000;
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const dateOf = (time: number) => new Date(time).toISOString().slice(0, 10);
const dayOf = (value: string | undefined) => {
  if (!value || !/^(20\d\d)-(0[1-9]|1[0-2])-([012]\d|3[01])$/.test(value)) return null;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && dateOf(ms) === value ? ms : null;
};
const localDay = (time: string | null | undefined) => time ? toKstDate(Date.parse(time)) : null;
type PromotionSummary = { event_id: string; status: string };

export default function CalendarPage({ searchParams }: PageProps<"/organizer/calendar">) {
  return <OrganizerFrame title="주최자 캘린더">
    <Suspense fallback={<p>일정을 불러오고 있어요.</p>}><Calendar searchParams={searchParams} /></Suspense>
  </OrganizerFrame>;
}

async function Calendar({ searchParams }: Pick<PageProps<"/organizer/calendar">, "searchParams">) {
  await connection();
  const [query, { at: now, result: events }] = await Promise.all([searchParams, loadOrganizerOverview()]);
  if ("error" in events) return <OrganizerError code={events.error.code} />;
  const client = await createG1Client();
  const promos = await client.rpc("g1_my_promotions");
  const promotion = new Map<string, string>();
  for (const row of (promos.data ?? []) as PromotionSummary[]) {
    if (!promotion.has(row.event_id)) promotion.set(row.event_id, row.status);
  }
  const fallback = dayOf(toKstDate(now)) ?? 0;
  const selected = dayOf(typeof query.date === "string" ? query.date : undefined) ?? fallback;
  const week = query.view === "week";
  const current = new Date(selected);
  const monthStart = Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1);
  const monthEnd = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1);
  const first = week ? selected - current.getUTCDay() * DAY : monthStart - new Date(monthStart).getUTCDay() * DAY;
  const count = week ? 7 : Math.ceil((monthEnd - first) / DAY / 7) * 7;
  const href = (time: number, weekly = week) => "/organizer/calendar?view=" + (weekly ? "week" : "month") + "&date=" + dateOf(time);
  const previous = week ? selected - 7 * DAY : Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1);
  const next = week ? selected + 7 * DAY : monthEnd;
  const filtered = events.data.filter((event) => {
    const from = localDay(event.start_at);
    const until = localDay(event.end_at ? new Date(Date.parse(event.end_at) - 1).toISOString() : null) ?? from;
    return (from !== null && until !== null && from <= dateOf(selected) && until >= dateOf(selected))
      || localDay(event.application_deadline
        ? new Date(Date.parse(event.application_deadline) - (event.application_deadline_is_date_only ? 1 : 0)).toISOString()
        : null) === dateOf(selected);
  });
  const items = events.data.map((e) => {
    const start = localDay(e.start_at);
    const last = localDay(e.end_at ? new Date(Date.parse(e.end_at) - 1).toISOString() : null) ?? start;
    const deadline = localDay(e.application_deadline
      ? new Date(Date.parse(e.application_deadline) - (e.application_deadline_is_date_only ? 1 : 0)).toISOString()
      : null);
    return { start, last, deadline };
  });
  return <>
    <nav aria-label="캘린더 보기" className="flex flex-wrap gap-3">
      <Link href={href(selected, false)} aria-current={!week ? "page" : undefined}>월간</Link>
      <Link href={href(selected, true)} aria-current={week ? "page" : undefined}>주간</Link>
      <Link href={href(previous)}>이전 {week ? "주" : "달"}</Link>
      <Link href={href(next)}>다음 {week ? "주" : "달"}</Link>
      <Link href={href(fallback)}>오늘</Link>
    </nav>
    <section className={card}>
      <h2 className="font-bold">{week ? dateOf(first) + " ~ " + dateOf(first + 6 * DAY) : dateOf(monthStart).slice(0, 7)} KST</h2>
      <div className="mt-3 grid grid-cols-7 text-center">
        {weekdays.map((day) => <span key={day}>{day}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const time = first + i * DAY;
          const date = dateOf(time);
          const hasEvent = items.some(({ start, last }) => start !== null && last !== null && start <= date && last >= date);
          const hasDeadline = items.some(({ deadline }) => deadline === date);
          return <Link key={date} href={href(time)} aria-current={time === selected ? "date" : undefined}
            aria-label={date + (hasEvent ? " 행사" : "") + (hasDeadline ? " 신청 마감" : "")}
            className={"grid min-h-11 place-items-center rounded-button border " + (time === selected ? "border-charcoal bg-brand-lime text-charcoal" : "border-transparent")}>
            {Number(date.slice(-2))}
            <span aria-hidden className="flex gap-1">{hasEvent && <span className="text-brand-purple">●</span>}{hasDeadline && <span className="text-amber-700">●</span>}</span>
          </Link>;
        })}
      </div>
      <p className="mt-2 text-sm"><span className="text-brand-purple">●</span> 행사 <span className="text-amber-700">●</span> 신청 마감</p>
    </section>
    <section className={card}>
      <h2 className="font-bold">{dateOf(selected)} 일정</h2>
      {!filtered.length && <p>이 날짜에 표시할 일정이 없어요.</p>}
      <ul className="divide-y divide-line">
        {filtered.map((event) => <li key={event.id} className="py-2">
          <Link className="font-bold underline" href={"/organizer/events/" + event.id}>{event.title}</Link>
          <p>{eventLabel(event)} · {event.published_at ? "공개" : "비공개"} · {event.status === "ended" ? "개최 완료" : (event.start_at && Date.parse(event.start_at) > now ? "개최 예정" : "일정 확인")}</p>
          <p>{event.current_count === null ? "신청 인원 미집계" : `신청 ${event.current_count}${event.capacity_limit ? " / " + event.capacity_limit : ""}명`}
            {event.capacity_limit !== null && (event.current_count ?? 0) >= event.capacity_limit ? " · 만석" : ""}
            {event.applications_manually_closed_at ? " · 수동 마감" : ""}
          </p>
          {event.application_deadline && <p>신청 마감 {new Date(Date.parse(event.application_deadline) - (event.application_deadline_is_date_only ? 1 : 0))
            .toLocaleString("ko-KR", { timeZone: "Asia/Seoul", ...(event.application_deadline_is_date_only ? { dateStyle: "short" } : {}) })}</p>}
          {promotion.has(event.id) && <p>홍보 {({ active: "진행 중", paused: "일시정지", exhausted: "소진", ended: "종료", canceled: "취소" } as Record<string, string>)[promotion.get(event.id) ?? ""]}</p>}
        </li>)}
      </ul>
    </section>
  </>;
}
