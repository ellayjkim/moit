import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { OrganizerFrame, OrganizerError, card } from "@/components/organizer/OrganizerFrame";
import { loadOrganizerOverview } from "@/lib/supabase/g1";
import { createG1Client } from "@/lib/supabase/server";
import { getPromotionUsage, type PromotionClock } from "@/lib/organizer/promotion";

import { PromotionProductForm } from "@/components/organizer/PromotionProductForm";

type Promotion = PromotionClock & { id: string; event_id: string; pause_reason: string | null };

async function request(form: FormData) {
  "use server";
  const client = await createG1Client(true);
  const { error } = await client.rpc("g1_request_promotion", {
    event_id: form.get("event_id"), product_days: Number(form.get("days")),
    acknowledged: form.get("acknowledged") === "on",
  });
  redirect(error ? "/organizer/promotions?error=request" : "/organizer/promotions?submitted=1");
}

export default function PromotionsPage({ searchParams }: PageProps<"/organizer/promotions">) {
  return <OrganizerFrame title="프리미엄 행사 홍보">
    <Suspense fallback={<p>홍보 현황을 불러오고 있어요.</p>}><Promotions searchParams={searchParams} /></Suspense>
  </OrganizerFrame>;
}

async function Promotions({ searchParams }: Pick<PageProps<"/organizer/promotions">, "searchParams">) {
  await connection();
  const client = await createG1Client();
  const [{ at: now, result: events }, promotions, query] = await Promise.all([loadOrganizerOverview(), client.rpc("g1_my_promotions"), searchParams]);
  if ("error" in events) return <OrganizerError code={events.error.code} />;
  if (promotions.error) return <p>홍보 현황을 불러오지 못했어요.</p>;
  const eligible = events.data.filter((e) => e.review_status === "approved" && e.published_at
    && (e.status === "active" || e.status === "changed")
    && (!e.end_at || Date.parse(e.end_at) > now)
    && (!e.application_deadline || Date.parse(e.application_deadline) > now));
  return <>
    {query.error && <p role="alert">신청하지 못했어요. 행사 상태와 운영 정책 동의를 확인해 주세요.</p>}
    <PromotionProductForm events={eligible.map(({ id, title, venue }) => ({ id, title, venue: venue ?? null }))}
      hasSuccess={query.submitted === "1"} action={request} />
    <h2 className="text-lg font-bold">홍보 내역</h2>
    {(promotions.data as Promotion[]).map((p) => {
      const event = events.data.find((e) => e.id === p.event_id);
      const usage = getPromotionUsage(p, now, { eventEnd: event?.end_at ?? null, applicationDeadline: event?.application_deadline ?? null });
      const states = { active: "홍보 중", paused: "일시정지", exhausted: "시간 소진", ended: "종료", canceled: "취소" };
      const reasons: Record<string, string> = { platform: "서비스 오류", review: "검수 중", unpublished: "비공개", manually_closed: "수동 마감", full: "만석" };
      return <section key={p.id} className={card}>
        <Link className="font-bold underline" href={"/organizer/events/" + p.event_id}>{event?.title ?? "행사"}</Link>
        <p>{states[p.status]}{p.pause_reason ? " · " + (reasons[p.pause_reason] ?? "상태 확인 필요") : ""}</p>
        <p>사용 {Math.floor(usage.used_seconds / 60).toLocaleString("ko-KR")}분 · 남은 시간 {Math.ceil(usage.remaining_seconds / 60).toLocaleString("ko-KR")}분</p>
      </section>;
    })}
  </>;
}
