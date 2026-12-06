import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { listAdminReviewQueue } from "@/lib/supabase/g1";
import { reviewEvent } from "@/lib/organizer/review";
import { signReviewPoster } from "@/lib/supabase/posters";
import { OrganizerError, card, outline, primary } from "@/components/organizer/OrganizerFrame";

async function reviewAction(id: string, form: FormData) {
  "use server";
  const action = form.get("decision");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 1000);
  if (action !== "approve" && action !== "reject") redirect("/admin/reviews?error=input");
  if (action === "reject" && !reason) redirect("/admin/reviews?error=reason");
  const result = await reviewEvent(id, action, reason);
  redirect("/admin/reviews" + ("error" in result ? "?error=review" : ""));
}

export default function ReviewPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <main className="mx-auto grid w-full max-w-4xl gap-4 px-4 py-8">
      <h1 className="text-3xl font-bold">행사 검수</h1>
      <Suspense fallback={<p>검수 목록을 불러오고 있어요.</p>}><Queue searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function Queue({ searchParams }: Pick<PageProps<"/admin/reviews">, "searchParams">) {
  await connection();
  const [result, query] = await Promise.all([listAdminReviewQueue(), searchParams]);
  if ("error" in result) return <OrganizerError code={result.error.code} />;
  const events = await Promise.all(result.data.map(async (event) => ({
    ...event, reviewUrl: event.has_poster ? await signReviewPoster(event.id) : null,
  })));
  return <>
    <nav className="flex flex-wrap gap-2" aria-label="운영자 메뉴">
      <Link className={outline} href="/admin/ads">브랜드 광고 관리</Link>
      <Link className={outline} href="/admin/promotions">행사 홍보 운영</Link>
    </nav>
    {query.error && <p role="alert" className="rounded-button bg-danger-bg p-3 text-danger">
      {query.error === "reason" ? "반려 이유를 입력해 주세요." : "검수를 완료하지 못했어요. 행사와 포스터 상태를 확인해 주세요."}
    </p>}
    {events.length === 0 && <p className={card}>검수 대기 행사가 없어요.</p>}
    {events.map((event) => <section className={card} key={event.id}>
      <h2 className="text-xl font-bold">{event.title}</h2>
      <dl className="my-3 grid gap-1 text-sm">
        <div>주최: {event.organizer_name}</div><div>장소: {event.venue}</div>
        <div>일정: {event.start_at ? new Date(event.start_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "미확인"}</div>
        <div>참가비: {event.fee ?? "미확인"} · 자격: {event.eligibility} · 연령: {event.age_policy}</div>
        <div>출처: {event.source_url ?? event.source_note}</div>
      </dl>
      {event.description && <p className="my-2 whitespace-pre-wrap">{event.description}</p>}
      {event.reviewUrl && <a className="my-3 block text-sm text-brand-purple underline" href={event.reviewUrl}
        target="_blank" rel="noreferrer">검수용 비공개 포스터 열기</a>}
      <form action={reviewAction.bind(null, event.id)} className="grid gap-3">
        <label>검수 메모<textarea name="reason" maxLength={1000} className="mt-1 block w-full rounded-button border border-line px-2 py-1" /></label>
        <div className="flex gap-2">
          <button name="decision" value="approve" className={primary}>승인</button>
          <button name="decision" value="reject" className={outline}>반려</button>
        </div>
        <p className="text-sm text-text-muted">승인 후에도 주최자가 공개하기 전까지는 비공개예요.</p>
      </form>
    </section>)}
  </>;
}
