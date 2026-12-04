import { Suspense } from "react";
import { CalendarDays, ChevronRight, LayoutGrid, Plus, Users, Zap } from "lucide-react";
import Link from "next/link";
import { loadOrganizerOverview } from "@/lib/supabase/g1";
import { OrganizerError, OrganizerFrame, card, primary } from "@/components/organizer/OrganizerFrame";

export default function DashboardPage() {
  return <OrganizerFrame title="주최자 대시보드"><Suspense fallback={<p>행사를 불러오고 있어요.</p>}><Dashboard /></Suspense></OrganizerFrame>;
}

async function Dashboard() {
  const { at, result: events } = await loadOrganizerOverview();
  if ("error" in events) return <OrganizerError code={events.error.code} />;
  const stats = [
    ["진행 행사", events.data.filter((e) => e.published_at && ["active", "changed"].includes(e.status)
      && (!e.end_at || Date.parse(e.end_at) > at)).length, "active"],
    ["참가 신청", events.data.reduce((sum, e) => sum + (e.current_count ?? 0), 0), "applicants"],
    ["검수 대기", events.data.filter((e) => e.review_status === "pending").length, "pending"],
  ] as const;
  return <>
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-text-muted">내 행사 기준 · {new Date(at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</p>
      <Link href="/organizer/events/new" className={primary + " inline-flex items-center gap-1"}><Plus size={18} aria-hidden /> 행사 등록</Link>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">{stats.map(([label, value, view]) =>
      <Link key={view} className={card + " bg-surface-muted hover:border-brand-purple"} href={"/organizer/events?view=" + view}>
        <p className="text-sm text-text-muted">{label}</p><p className="mt-2 font-display text-4xl font-bold text-brand-purple">{value}</p><span className="mt-2 flex items-center justify-end gap-1 text-xs text-text-muted">상세보기 <ChevronRight size={14} aria-hidden /></span>
      </Link>)}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      <DashboardLink href="/organizer/events" title="내 행사 관리" subtitle="등록 행사 · 수정 · 취소" icon={CalendarDays} />
      <DashboardLink href="/organizer/events?view=applicants" title="신청자 관리" subtitle="신청자 목록 · 신청 상태" icon={Users} />
      <DashboardLink href="/organizer/promotions" title="프리미엄 홍보" subtitle="홍보 신청 · 잔여 시간" icon={Zap} />
      <div className={card + " flex items-center gap-3"}>
        <LayoutGrid className="text-brand-purple" size={21} aria-hidden />
        <span>수요조사 결과 <span className="text-sm text-text-muted">연동 예정</span></span>
      </div>
    </div>
  </>;
}

function DashboardLink({ href, title, subtitle, icon: Icon }: {
  href: string; title: string; subtitle: string; icon: typeof CalendarDays;
}) {
  return <Link href={href} className={card + " flex min-w-0 items-center gap-3 hover:border-brand-purple"}>
    <span className="shrink-0 rounded-button bg-lavender p-2 text-brand-purple"><Icon size={21} strokeWidth={1.8} aria-hidden /></span>
    <span className="flex-1"><span className="block font-bold">{title}</span><span className="block text-sm text-text-muted">{subtitle}</span></span>
    <ChevronRight className="shrink-0 text-text-muted" size={18} aria-hidden />
  </Link>;
}
