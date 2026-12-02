import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarCell, DayMark } from "@/lib/participant/calendar/build-calendar";

// 월간 달력 (UI_GUIDE: 공통 월간 달력 — 주최자 캘린더도 재사용할 수 있게 표시 데이터만 받는다).
// Codex 화면과 함께 쓰게 되면 협의 후 src/components/shared 로 옮긴다.

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const DOT: Record<DayMark, { className: string; label: string }> = {
  going: { className: "bg-brand-purple", label: "참여 예정" },
  attended: { className: "bg-brand-lime ring-1 ring-inset ring-charcoal", label: "다녀옴" },
  saved: { className: "ring-[1.5px] ring-inset ring-brand-purple", label: "저장" },
  canceled: { className: "bg-text-disabled", label: "취소됨" },
  deadline: { className: "bg-deadline", label: "신청 마감" },
};

export function MonthCalendar({
  monthLabel,
  prevHref,
  nextHref,
  weeks,
  legend = ["going", "attended", "saved", "deadline", "canceled"],
}: {
  monthLabel: string;
  prevHref: string;
  nextHref: string;
  weeks: CalendarCell[][];
  legend?: DayMark[];
}) {
  return (
    <section aria-label={`${monthLabel} 달력`} className="rounded-card border border-line p-3 lg:p-4">
      <div className="mb-2 flex items-center justify-between">
        <Link href={prevHref} aria-label="이전 달" className="flex h-10 w-10 items-center justify-center rounded-chip hover:bg-surface-muted">
          <ChevronLeft aria-hidden size={20} />
        </Link>
        <span className="font-display text-base font-bold">{monthLabel}</span>
        <Link href={nextHref} aria-label="다음 달" className="flex h-10 w-10 items-center justify-center rounded-chip hover:bg-surface-muted">
          <ChevronRight aria-hidden size={20} />
        </Link>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-y-0.5 text-center">
        <thead>
          <tr>
            {WEEKDAYS.map((w, i) => (
              <th key={w} scope="col" className={`pb-1 text-[11px] font-medium ${i === 0 ? "text-danger" : "text-text-subtle"}`}>
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].date}>
              {week.map((c) => (
                <td key={c.date} className="p-0">
                  <Link
                    href={c.href}
                    aria-current={c.isSelected ? "date" : undefined}
                    aria-label={`${c.date}${c.marks.length ? ` · ${c.marks.map((m) => DOT[m].label).join(", ")}` : ""}`}
                    className={`mx-auto flex h-11 w-full max-w-12 flex-col items-center justify-center gap-0.5 rounded-[10px] text-sm ${
                      c.isSelected
                        ? "bg-brand-lime font-bold text-charcoal ring-1 ring-inset ring-charcoal"
                        : c.isToday
                          ? "font-bold text-brand-purple-deep ring-[1.5px] ring-inset ring-brand-purple"
                          : c.inMonth
                            ? c.isSunday
                              ? "text-danger hover:bg-surface-muted"
                              : "hover:bg-surface-muted"
                            : "text-text-disabled"
                    }`}
                  >
                    {c.day}
                    <span className="flex h-1.5 gap-0.5" aria-hidden>
                      {c.marks.map((m) => (
                        <span key={m} className={`h-1.5 w-1.5 rounded-full ${DOT[m].className}`} />
                      ))}
                    </span>
                  </Link>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-text-subtle">
        {legend.map((m) => (
          <li key={m} className="flex items-center gap-1">
            <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[m].className}`} />
            {DOT[m].label}
          </li>
        ))}
      </ul>
    </section>
  );
}
