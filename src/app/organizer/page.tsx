import { Suspense } from "react";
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
      <Link href="/organizer/events/new" className={primary}>행사 등록</Link>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">{stats.map(([label, value, view]) =>
      <Link key={view} className={card} href={"/organizer/events?view=" + view}>
        <p className="text-sm text-text-muted">{label}</p><p className="font-display text-4xl font-bold text-brand-purple">{value}</p>
      </Link>)}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Link href="/organizer/events" className={card}>내 행사 관리</Link>
      <Link href="/organizer/events?view=applicants" className={card}>신청자 관리</Link>
      <div className={card}>프리미엄 홍보 <span className="text-sm text-text-muted">준비 중</span></div>
      <div className={card}>수요조사 결과 <span className="text-sm text-text-muted">연동 예정</span></div>
    </div>
  </>;
}
