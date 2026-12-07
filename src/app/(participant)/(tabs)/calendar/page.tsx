import { isLiveData, loginHref, showsDemoNotice } from "@/lib/participant/api/live-mode";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, Check, ChevronRight } from "lucide-react";
import { toggleAttendance } from "@/lib/participant/attendance/actions";
import { MonthCalendar } from "@/components/participant/MonthCalendar";
import type { CalendarCard, CalendarView } from "@/lib/participant/calendar/build-calendar";
import { loadCalendar } from "@/lib/participant/calendar/load-calendar";

export const metadata: Metadata = {
  title: "캘린더 · MOIT 모잇",
};

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <div className="mx-auto w-full max-w-[960px] px-4 pt-4 pb-8 lg:pt-8">
      <p className="font-display text-[10px] font-bold tracking-[0.12em] text-brand-purple lg:text-xs">MY CULTURE ARCHIVE</p>
      <h1 className="mt-0.5 text-xl font-bold lg:text-[28px]">나의 문화생활 기록</h1>
      <Suspense fallback={<div className="mt-3 h-80 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CalendarContent({ searchParams }: Pick<PageProps<"/calendar">, "searchParams">) {
  const { view, query } = await loadCalendar(await searchParams);
  if (view.kind === "anon") return <AnonCalendar />;
  return <MemberCalendar view={view} query={query} />;
}

function AnonCalendar() {
  return (
    <div className="mt-4 flex flex-col items-center gap-3 rounded-card bg-lavender px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-button bg-surface text-brand-purple">
        <CalendarDays aria-hidden size={24} />
      </span>
      <p className="font-bold">로그인하면 신청·저장한 행사가 달력에 모여요</p>
      {isLiveData() && (
        <Link
          href={loginHref("/calendar")}
          className="mt-1 inline-flex h-12 items-center rounded-button bg-brand-lime px-6 font-bold text-charcoal ring-1 ring-inset ring-charcoal"
        >
          로그인하기
        </Link>
      )}
      {showsDemoNotice() && (
        <p className="text-xs text-text-subtle">로그인은 연동 예정이에요. 지금은 오른쪽 위 ‘시연’ 메뉴에서 이용자를 골라 볼 수 있어요.</p>
      )}
    </div>
  );
}

function MemberCalendar({ view, query }: { view: Extract<CalendarView, { kind: "member" }>; query: { month: string; date: string } }) {
  return (
    <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
      <div className="lg:w-[420px] lg:flex-none">
        <MonthCalendar monthLabel={view.monthLabel} prevHref={view.prevHref} nextHref={view.nextHref} weeks={view.weeks} />
        <div className="mt-2 flex items-center justify-between text-xs text-text-subtle">
          <span>이번 달 내 행사 {view.monthCount}개</span>
          <Link href={view.todayHref} className="font-semibold text-brand-purple">
            오늘로
          </Link>
        </div>
      </div>

      <section aria-labelledby="selected-day" className="min-w-0 flex-1">
        <h2 id="selected-day" className="mb-2 text-sm font-bold">
          {view.selectedLabel}
        </h2>
        {view.cards.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-card border border-line px-6 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-button bg-lavender text-brand-purple">
              <CalendarDays aria-hidden size={22} />
            </span>
            <p className="text-sm font-semibold">이 날은 일정이 없어요</p>
            <p className="text-xs text-text-subtle">다른 날짜를 눌러 보거나, 홈·지도에서 행사를 저장해 보세요.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {view.cards.map((c) => (
              <li key={c.eventId}>
                <DayCard card={c} query={query} />
              </li>
            ))}
          </ul>
        )}
        {/* '다녀왔어요'는 서버 API 전까지 시연에서만 (운영에서 브라우저 쿠키 기록을 남기지 않는다) */}
        {!isLiveData() && (
        <p className="mt-3 text-xs text-text-subtle">
          주최자가 행사를 종료 처리한 뒤 ‘다녀왔어요’를 눌러 나만의 기록을 남겨요. 신청했다고 자동으로 기록되지는 않고, 남긴 기록은 언제든 지울 수 있어요.
          {showsDemoNotice() ? " 시연용 이용자의 기록은 예시 데이터예요." : null}
        </p>
        )}
      </section>
    </div>
  );
}

const BADGE: Record<CalendarCard["badges"][number]["tone"], string> = {
  going: "bg-lavender text-brand-purple-deep",
  attended: "bg-brand-lime text-charcoal",
  saved: "bg-surface text-brand-purple-deep ring-1 ring-inset ring-brand-purple",
  neutral: "bg-surface-muted text-text-muted",
  deadline: "bg-status-unknown-bg text-deadline",
  canceled: "bg-status-ineligible-bg text-status-ineligible-fg",
};

function DayCard({ card, query }: { card: CalendarCard; query: { month: string; date: string } }) {
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1">
          {card.badges.map((b) => (
            <span key={b.label} className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold ${BADGE[b.tone]}`}>
              {b.label}
            </span>
          ))}
        </div>
        <p className={`truncate text-sm font-bold ${card.tone === "normal" ? "" : "text-text-muted"}`}>{card.title}</p>
        <p className="text-xs text-text-muted">{card.note ?? card.meta}</p>
      </div>
      {card.href && <ChevronRight aria-hidden size={18} className="flex-none text-text-subtle" />}
    </>
  );
  const box = `flex items-center gap-3 rounded-card p-3.5 ${
    card.tone === "canceled" ? "bg-surface-muted" : "border border-line"
  }`;
  const main = card.href ? (
    <Link href={card.href} className={`${box} hover:bg-surface-muted`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
  if (!card.attendance || isLiveData()) return main;
  const attended = card.attendance === "attended";
  return (
    <div className="flex flex-col gap-1.5">
      {main}
      <form action={toggleAttendance} className="flex justify-end">
        <input type="hidden" name="eventId" value={card.eventId} />
        <input type="hidden" name="month" value={query.month} />
        <input type="hidden" name="date" value={query.date} />
        <button
          type="submit"
          aria-pressed={attended}
          aria-label={`${card.title} 다녀왔어요`}
          title={attended ? "다시 누르면 기록이 취소돼요" : "다녀온 행사로 기록해요"}
          className={`inline-flex h-9 items-center gap-1 rounded-chip px-3 text-xs font-bold ${
            attended ? "bg-brand-lime text-charcoal ring-1 ring-inset ring-charcoal" : "border border-line text-text-muted hover:bg-surface-muted"
          }`}
        >
          {attended && <Check aria-hidden size={14} />}
          다녀왔어요
        </button>
      </form>
    </div>
  );
}
