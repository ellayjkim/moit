import { Suspense } from "react";
import Link from "next/link";
import { loadOrganizerOverview } from "@/lib/supabase/g1";
import { OrganizerError, OrganizerFrame, card, EventBadge, primary } from "@/components/organizer/OrganizerFrame";

export default function EventsPage({ searchParams }: PageProps<"/organizer/events">) {
  return <OrganizerFrame title="내 행사 관리">
    <div><Link className={primary} href="/organizer/events/new">새 행사 등록</Link></div>
    <Suspense fallback={<p>목록을 불러오고 있어요.</p>}><EventRows searchParams={searchParams} /></Suspense>
  </OrganizerFrame>;
}

async function EventRows({ searchParams }: Pick<PageProps<"/organizer/events">, "searchParams">) {
  const [{ at, result }, params] = await Promise.all([loadOrganizerOverview(), searchParams]);
  if ("error" in result) return <OrganizerError code={result.error.code} />;
  const events = result.data.filter((e) => params.view === "pending" ? e.review_status === "pending"
    : params.view === "active" ? e.published_at && ["active", "changed"].includes(e.status) && (!e.end_at || Date.parse(e.end_at) > at)
      : params.view === "applicants" ? e.application_channel === "internal" : true);
  if (!events.length) return <p className={card}>해당하는 행사가 없어요.</p>;
  return <ul className="grid gap-3">{events.map((event) => <li key={event.id} className={card}>
    <Link href={"/organizer/events/" + event.id} className="block">
      <EventBadge event={event} />
      <h2 className="mt-2 text-lg font-bold">{event.title}</h2>
      <p className="text-sm text-text-muted">{event.venue ?? "장소 미정"}{event.current_count === null ? "" : " · 신청 " + event.current_count + "명"}</p>
      {event.current_count !== null && event.capacity_limit !== null && <div className="mt-2 max-w-56">
        <p className="font-display text-sm font-semibold text-brand-purple">{event.current_count} / {event.capacity_limit}명</p>
        <progress className="w-full accent-brand-purple" value={event.current_count} max={event.capacity_limit} aria-label="신청 정원" />
      </div>}
    </Link>
  </li>)}</ul>;
}
