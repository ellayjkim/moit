import Link from "next/link";
import type { ReactNode } from "react";
import type { OrganizerEvent } from "@/lib/supabase/g1";

export const card = "rounded-card border border-line bg-surface p-5";
export const primary = "inline-block rounded-button bg-brand-lime px-4 py-3 font-bold text-charcoal";
export const outline = "inline-block rounded-button border border-line px-3 py-2 font-semibold";

export function OrganizerFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-surface-muted text-text">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-7">
        <div>
          <p className="font-display text-xs font-bold tracking-widest text-brand-purple">ORGANIZER</p>
          <h1 className="mt-1 text-3xl font-bold">{title}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}

export function eventLabel(e: OrganizerEvent) {
  if (e.status === "canceled") return "취소";
  if (e.status === "ended") return "종료";
  if (e.published_at) return "공개";
  return { draft: "초안", pending: "검수 대기", approved: "승인 · 공개 대기", rejected: "반려", suspended: "정지" }[e.review_status];
}

export function EventBadge({ event }: { event: OrganizerEvent }) {
  const tone = event.status === "canceled" || event.review_status === "rejected" || event.review_status === "suspended"
    ? "bg-danger-bg text-danger"
    : event.status === "ended" ? "bg-surface-muted text-text-muted"
      : event.review_status === "pending" ? "bg-status-unknown-bg text-deadline"
        : event.published_at ? "bg-status-eligible-bg text-status-eligible-fg" : "bg-lavender text-brand-purple-deep";
  return <span className={"rounded-chip px-2 py-1 text-xs font-semibold " + tone}>{eventLabel(event)}</span>;
}

export function OrganizerError({ code }: { code: string }) {
  return <p className={card}>
    {code === "UNAUTHENTICATED" ? <>로그인이 필요해요. <Link href="/auth/login" className="text-brand-purple underline">GitHub 로그인</Link></>
      : "접근 권한이나 행사 상태를 확인해 주세요."}
  </p>;
}
