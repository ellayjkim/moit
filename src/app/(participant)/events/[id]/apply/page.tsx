import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ApplyForm } from "@/components/participant/ApplyForm";
import { DemoBadge } from "@/components/participant/badges";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { EventPoster } from "@/components/participant/EventPoster";
import { loadEventDetail } from "@/lib/participant/events/load-detail";
import { getViewerProfile } from "@/lib/participant/events/source";

export const metadata: Metadata = {
  title: "참가 신청 · MOIT 모잇",
};

export default function ApplyPage({ params }: PageProps<"/events/[id]/apply">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={null}>
        <ApplyContent params={params} />
      </Suspense>
    </>
  );
}

async function ApplyContent({ params }: Pick<PageProps<"/events/[id]/apply">, "params">) {
  const { id } = await params;
  const [view, profile] = await Promise.all([loadEventDetail(id), getViewerProfile()]);
  if (!view) notFound();
  // 화면에서 신청할 수 없는 상태면 상세로 돌려보낸다. 최종 판단은 F4 서버 재검증이다.
  // 이미 신청했으면(시연 기록 포함) 상세로 돌려보낸다.
  if ((view.action.kind !== "apply" && view.action.kind !== "conditional_apply") || view.myApplication) redirect(`/events/${id}`);

  const schedule = view.rows.find((r) => r.label === "일시")?.value;
  const fee = view.rows.find((r) => r.label === "참가비")?.value;

  return (
    <>
      <DetailTopBar title="참가 신청" fallbackHref={`/events/${id}`} />
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 pt-4 lg:py-10">
        <h1 className="sr-only lg:not-sr-only lg:text-2xl lg:font-bold">참가 신청</h1>

        <div className="flex items-center gap-3 px-4 lg:px-0">
          <EventPoster poster={view.poster} compact className="h-[70px] w-14 flex-none" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-bold">{view.title}</p>
              {view.isDemo && <DemoBadge label={view.dataLabel} />}
            </div>
            <p className="text-xs text-text-muted">{[schedule, fee].filter(Boolean).join(" · ")}</p>
          </div>
        </div>

        <section aria-labelledby="apply-info" className="mx-4 rounded-card border border-line p-4 lg:mx-0">
          <h2 id="apply-info" className="mb-1 text-sm font-bold">
            신청 정보
          </h2>
          <dl className="text-sm">
            <div className="flex gap-3 border-b border-line py-2.5">
              <dt className="w-20 flex-none text-text-subtle">닉네임</dt>
              <dd className={profile ? "" : "text-text-muted"}>{profile?.nickname ?? "로그인 후 표시돼요"}</dd>
            </div>
            <div className="flex gap-3 border-b border-line py-2.5">
              <dt className="w-20 flex-none text-text-subtle">주최자에게</dt>
              <dd>
                닉네임 · 신청 시각{view.onsiteIdCheck ? " · 현장 신분증 확인 필요 여부" : ""}
                <p className="mt-0.5 text-xs text-text-subtle">생년월일·이메일은 공개되지 않아요</p>
              </dd>
            </div>
            <div className="flex gap-3 py-2.5">
              <dt className="w-20 flex-none text-text-subtle">참가비</dt>
              <dd>
                {fee}
                <p className="mt-0.5 text-xs text-text-subtle">입금 안내는 신청 승인 후 주최자가 제공해요. 모잇은 결제·환불을 처리하지 않아요.</p>
              </dd>
            </div>
          </dl>
        </section>

        <ApplyForm
          eventId={view.id}
          requiresAgeNotice={view.action.requiresAgeNotice === true}
          label={view.action.label}
          ageNotice={view.ageNotice}
        />
      </main>
    </>
  );
}
