import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { applicantAction, closureAction, eventAction } from "@/app/organizer/actions";
import Link from "next/link";
import { registrationSteps, WorkflowSteps } from "@/components/organizer/WorkflowSteps";
import { EventEditor } from "@/components/organizer/EventEditor";
import { OrganizerError, OrganizerFrame, card, EventBadge, outline, primary } from "@/components/organizer/OrganizerFrame";
import { getCatalog, listOrganizerApplicants, listOrganizerEvents } from "@/lib/supabase/g1";

export default function DetailPage(props: PageProps<"/organizer/events/[id]">) {
  return <OrganizerFrame title="행사 상세"><Suspense fallback={<p>행사를 불러오고 있어요.</p>}><Detail {...props} /></Suspense></OrganizerFrame>;
}

async function Detail({ params, searchParams }: PageProps<"/organizer/events/[id]">) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) notFound();
  const result = await listOrganizerEvents(id);
  if ("error" in result) return <OrganizerError code={result.error.code} />;
  const event = result.data[0];
  if (!event) notFound();
  const [apps, catalog] = await Promise.all([listOrganizerApplicants(id), getCatalog()]);
  const active = ["active", "changed"].includes(event.status);
  const draft = ["draft", "rejected"].includes(event.review_status);
  const internal = event.application_channel === "internal";
  const count = event.current_count;
  const limit = event.capacity_limit;
  const close = Boolean(event.applications_manually_closed_at);
  const missingReview = [
    !event.start_at && "행사 시작 일시",
    !event.venue?.trim() && "행사 장소",
    !event.source_url?.trim() && !event.source_note?.trim() && "공식 출처 URL 또는 출처 설명",
  ].filter(Boolean);
  return <>
    <WorkflowSteps labels={registrationSteps} current={event.review_status === "approved" ? 3 : event.review_status === "pending" ? 2 : 1} label="행사 등록 단계" />
    {event.review_status === "approved" && active && <section className={card + " border-brand-purple"}>
      <h2 className="font-bold">{event.published_at ? "행사가 공개 중이에요" : "행사가 승인됐어요"}</h2>
      <p className="mt-1 text-sm text-text-muted">{event.published_at
        ? "공개된 행사는 프리미엄 홍보를 신청할 수 있어요."
        : "주최자가 아래 행사 공개 버튼을 눌러야 이용자에게 표시돼요."}</p>
      {event.published_at && <Link className={outline + " mt-3 text-brand-purple-deep"} href="/organizer/promotions">프리미엄 홍보 신청</Link>}
    </section>}
    {query.error && <p role="alert" className="rounded-button bg-danger-bg p-3 text-danger">
      {query.error === "CAPACITY_FULL" ? "정원이 현재 신청 인원보다 작을 수 없어요." : "현재 행사 상태에서는 이 작업을 완료할 수 없어요."}
    </p>}
    {query.submitted && <p role="status" className="rounded-button bg-status-eligible-bg p-3 text-status-eligible-fg">✓ 행사 승인 요청이 완료되었어요.</p>}
    <section className={card}>
      <EventBadge event={event} />
      <h2 className="mt-2 text-2xl font-bold">{event.title}</h2>
      <p className="text-text-muted">{event.venue ?? "장소 미정"}</p>
      <p className="mt-2 text-sm">검수: {event.review_status} · 공개: {event.published_at ? "공개" : "미공개"}</p>
      {event.review_note && <p className="mt-2 rounded-button bg-surface-muted p-3">{event.review_note}</p>}
      {active && <div className="mt-5 flex flex-wrap gap-2">
        {draft && <form action={eventAction.bind(null, id, "submit_review")}>
          <button className={primary + " disabled:opacity-50"} disabled={missingReview.length > 0}>검수 요청</button>
          {missingReview.length > 0 && <p className="mt-2 text-sm text-danger">검수 요청 전에 {missingReview.join(", ")}을 입력해 주세요.</p>}
        </form>}
        {event.review_status === "approved" && <form action={eventAction.bind(null, id, event.published_at ? "unpublish" : "publish")}>
          <button className={primary}>{event.published_at ? "공개 철회" : "행사 공개"}</button>
        </form>}
        <details className={outline}><summary className="cursor-pointer">행사 운영 종료 또는 취소</summary>
          <p className="my-2 text-sm">처리 후 신규 신청과 탐색 노출이 중단돼요.</p>
          <div className="flex gap-2">
            <form action={eventAction.bind(null, id, "end")}><button className={outline}>운영 종료 확인</button></form>
            <form action={eventAction.bind(null, id, "cancel")}><button className={outline}>행사 취소 확인</button></form>
          </div>
        </details>
      </div>}
    </section>
    <section className={card}>
      <h2 className="font-bold">참가 신청 현황</h2>
      <p className="mt-2">{count === null ? "모잇 내부 신청 집계 대상이 아니에요."
        : limit === null ? `신청 ${count}명 · 정원 제한 없음`
          : `신청 ${count} / ${limit}명 · 잔여 ${Math.max(0, limit - count)}명`}</p>
      {count !== null && limit !== null && <progress className="mt-2 w-full accent-brand-purple" value={count} max={limit} aria-label="현재 신청 인원" />}
      <p className="text-sm text-text-muted">접수·승인 인원을 합산한 수치로 실제 참석 인원이 아니에요.</p>
      {internal && active && event.published_at && <form className="mt-3" action={closureAction.bind(null, id, !close)}>
        <button className={outline}>{close ? "수동 마감 해제" : "신청 조기 마감"}</button></form>}
      {internal && "data" in apps && (apps.data.length === 0 ? <p className="mt-3 text-text-muted">신청자가 없어요.</p>
        : <ul className="mt-3 divide-y divide-line">{apps.data.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
          <div className="flex-1"><strong>{a.nickname}</strong> · {({submitted:"접수",accepted:"승인",rejected:"반려",canceled:"취소"})[a.status]}
            <p className="text-sm text-text-muted">{new Date(a.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
              {a.age_check_requirement === "onsite_id_required" ? " · 현장 신분증 확인 필요" : ""}</p></div>
          {a.status === "submitted" && active && <>
            <form action={applicantAction.bind(null, id, a.id, "accept")}><button className={outline}>승인</button></form>
            <form action={applicantAction.bind(null, id, a.id, "reject")}><button className={outline}>반려</button></form>
          </>}
        </li>)}</ul>)}
    </section>
    {active && (draft || event.review_status === "approved") && "data" in catalog && <details className={card}>
      <summary className="mb-4 cursor-pointer font-bold">행사 정보 수정</summary>
      {event.review_status === "approved" && <p className="mb-3 text-sm text-text-muted">핵심 정보를 바꾸면 공개가 중단되고 다시 검수해요.</p>}
      <EventEditor event={event} universities={catalog.data.universities} regions={catalog.data.regions} />
    </details>}
  </>;
}
