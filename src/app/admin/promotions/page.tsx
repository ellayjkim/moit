import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createG1Client } from "@/lib/supabase/server";
import { card, outline, primary } from "@/components/organizer/OrganizerFrame";

type Entry = { event_id: string; title: string; status: "active" | "paused"; platform_paused: boolean; pause_reason: string | null };
const pauses: Record<string, string> = { review: "재검수", unpublished: "비공개", manually_closed: "수동 마감", full: "만석", platform: "운영자 중지" };

async function setPause(eventId: string, paused: boolean) {
  "use server";
  const client = await createG1Client(true);
  const { error } = await client.rpc("g1_platform_pause_promotion", { event_id: eventId, paused });
  redirect(error ? "/admin/promotions?error=pause" : "/admin/promotions");
}

export default function AdminPromotions({ searchParams }: PageProps<"/admin/promotions">) {
  return <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-8">
    <h1 className="text-3xl font-bold">행사 홍보 운영</h1>
    <Suspense fallback={<p>홍보 현황을 불러오고 있어요.</p>}><Queue searchParams={searchParams} /></Suspense>
  </main>;
}

async function Queue({ searchParams }: Pick<PageProps<"/admin/promotions">, "searchParams">) {
  await connection();
  const client = await createG1Client();
  const { data, error } = await client.rpc("g1_admin_promotions");
  if (error) return <p>관리자 계정으로 접속해 주세요.</p>;
  const rows = data as Entry[];
  return <>
    <nav className="flex flex-wrap gap-2" aria-label="운영자 메뉴">
      <Link href="/admin/reviews" className={outline}>행사 검수</Link>
      <Link href="/admin/ads" className={outline}>브랜드 광고</Link>
    </nav>
    {(await searchParams).error && <p role="alert">홍보 상태를 변경하지 못했어요.</p>}
    <p className="text-sm text-text-muted">운영자 중지 중에는 잔여 시간이 차감되지 않아요. 해제 후에도 만석이나 비공개 상태가 남아 있으면 홍보는 일시정지 상태를 유지해요.</p>
    {!rows.length && <p className={card}>진행 또는 일시정지 중인 홍보가 없어요.</p>}
    {rows.map((row) => <section key={row.event_id} className={card + " flex flex-wrap items-center justify-between gap-3"}>
      <div>
        <h2 className="font-bold">{row.title}</h2>
        <p className="text-sm text-text-muted">{row.status === "active" ? "홍보 중" : "일시정지"}
          {row.pause_reason && " · " + (pauses[row.pause_reason] ?? "상태 확인 필요")}</p>
      </div>
      <form action={setPause.bind(null, row.event_id, !row.platform_paused)}>
        <button className={row.platform_paused ? primary : outline}>
          {row.platform_paused ? "운영자 중지 해제" : "운영자 중지"}
        </button>
      </form>
    </section>)}
  </>;
}
