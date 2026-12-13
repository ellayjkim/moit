import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, ShieldCheck, Zap } from "lucide-react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ApplyButton } from "@/components/participant/ApplyButton";
import { ApplicationStateLabel, DemoBadge, EligibilityBadge } from "@/components/participant/badges";
import { CapacityCard } from "@/components/participant/CapacityCard";
import { FavoriteButton } from "@/components/participant/FavoriteButton";
import { DetailTopBar, ShareButton } from "@/components/participant/DetailTopBar";
import { EventPoster } from "@/components/participant/EventPoster";
import type { EventDetailView } from "@/lib/participant/events/build-detail";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { errorText, parseErrorCode } from "@/lib/participant/api/map";
import { loadChatPreview } from "@/lib/participant/chat/load-chat";
import { loadEventDetail } from "@/lib/participant/events/load-detail";
import { MyApplicationButton } from "@/components/participant/MyApplicationButton";
import { getDemoPersona } from "@/lib/participant/events/source";
import { getSavedEventIds } from "@/lib/participant/favorites/favorites";
import { eventShareMetadata } from "@/lib/participant/share-metadata";

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const { id } = await params;
  const view = await loadEventDetail(id);
  return view ? eventShareMetadata(view) : { title: "행사를 찾을 수 없어요 · MOIT 모잇" };
}

// 행사 상세는 하단 탭이 없는 집중 화면이다(UI_GUIDE 3장). PC에서는 가로 메뉴를 보인다.
export default function EventDetailPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <DetailTopBar title="행사 상세" share="MOIT 행사" />
      <Suspense fallback={<DetailSkeleton />}>
        <DetailContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DetailContent({ params, searchParams }: Pick<PageProps<"/events/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [view, chat, savedIds, persona] = await Promise.all([
    loadEventDetail(id),
    loadChatPreview(id),
    getSavedEventIds(),
    getDemoPersona(),
  ]);
  if (!view) notFound();
  const applyError = parseErrorCode(sp.apply_error);

  return (
    <>
    {applyError && (
      <p role="alert" className="mx-auto mt-3 w-[calc(100%-2rem)] max-w-[960px] rounded-button bg-danger-bg px-3.5 py-3 text-sm font-semibold text-danger lg:mt-6 lg:w-[calc(100%-3rem)]">
        신청하지 못했어요. {errorText(applyError)}
      </p>
    )}
    {sp.applied && view.myApplication && (
      <p role="status" className="mx-auto mt-3 w-[calc(100%-2rem)] max-w-[960px] rounded-button bg-charcoal px-3.5 py-3 text-sm font-semibold text-surface lg:mt-6 lg:w-[calc(100%-3rem)]">
        참가 신청이 완료됐어요. 주최자가 확인하면 마이 &gt; 참가 신청 내역에서 결과를 볼 수 있어요.
      </p>
    )}
    <main className="mx-auto w-full max-w-[960px] flex-1 pb-[calc(84px+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[360px_1fr] lg:gap-10 lg:px-6 lg:py-8 lg:pb-12">
      <div className="flex justify-center bg-surface-muted py-5 lg:items-start lg:rounded-card lg:p-6">
        <div className="relative lg:sticky lg:top-24">
          <EventPoster
            poster={view.poster}
            sizes="(min-width: 1024px) 310px, 200px"
            className="h-[260px] w-[200px] lg:h-[400px] lg:w-[310px]"
          />
          {view.isDemo && (
            <span className="absolute top-2 right-2">
              <DemoBadge label={view.dataLabel} />
            </span>
          )}
        </div>
      </div>

      <div className="px-4 pt-4 lg:px-0 lg:pt-0">
        <div className="flex flex-wrap gap-1">
          <ApplicationStateLabel label={view.categoryLabel} />
          <EligibilityBadge result={view.result} />
          {view.onsiteIdCheck && (
            <span className="inline-flex h-6 items-center gap-1 rounded-md bg-lavender px-2 text-xs font-semibold text-brand-purple-deep">
              <ShieldCheck aria-hidden size={12} />
              현장 신분증 확인
            </span>
          )}
          {view.applicationLabel && <ApplicationStateLabel label={view.applicationLabel} />}
        </div>

        <div className="mt-2 flex items-start justify-between gap-3">
          <h1 className="text-xl font-bold lg:text-[28px] lg:leading-tight">{view.title}</h1>
          <span className="hidden lg:block">
            <ShareButton title={view.title} />
          </span>
        </div>
        {view.organizer && (
          <p className="mt-0.5 text-sm text-text-muted">
            주최 · {view.organizer}
            {view.officialUrl && (
              <>
                {" · "}
                <a href={view.officialUrl} target="_blank" rel="noopener noreferrer" className="text-brand-purple underline">
                  공식 안내
                </a>
              </>
            )}
          </p>
        )}

        {view.demoNote && view.dataLabel && (
          <p className="mt-3 rounded-button bg-charcoal p-3 text-xs leading-relaxed text-surface">
            <span className="mr-1.5 font-bold text-brand-lime">{view.dataLabel ?? "시연용"}</span>
            {view.demoNote}
          </p>
        )}

        {view.reasons.length > 0 && <ReasonBox reasons={view.reasons} />}

        <dl className="mt-3">
          {view.rows.map((r) => (
            <div key={r.label} className="flex gap-3 border-b border-line py-3 text-sm last:border-0">
              <dt className="w-16 flex-none text-text-subtle">{r.label}</dt>
              <dd className="min-w-0 flex-1">
                {r.value}
                {r.badge && (
                  <span className="ml-1.5 inline-flex h-5 items-center rounded-md bg-status-unknown-bg px-1.5 align-middle text-[11px] font-bold text-deadline">
                    {r.badge}
                  </span>
                )}
                {r.note && <p className="mt-0.5 text-xs text-text-subtle">{r.note}</p>}
              </dd>
            </div>
          ))}
        </dl>

        {view.capacity && (
          <div className="mt-2">
            <CapacityCard capacity={view.capacity} />
          </div>
        )}

        {view.updatedText && <p className="mt-3 text-xs text-text-subtle">{view.updatedText}</p>}

        <Link
          href={`/events/${view.id}/chat`}
          className="mt-4 flex items-center gap-3 rounded-card border border-line p-3.5 hover:bg-surface-muted"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-bold text-brand-purple">
                <Zap aria-hidden size={16} />
                번개팟 · 이 행사 대화방
              </span>
              <span className="text-xs text-text-subtle">메시지 {chat.count}</span>
            </span>
            <span className="mt-1 block truncate text-[13px] text-text-muted">
              {chat.last ? (
                <>
                  <b className="text-text">{chat.last.author}</b> {chat.last.body}
                </>
              ) : isLiveData() && !persona.viewer ? (
                "로그인하면 대화를 읽고 쓸 수 있어요."
              ) : (
                "아직 대화가 없어요. 첫 메시지를 남겨 보세요."
              )}
            </span>
          </span>
          <ChevronRight aria-hidden size={18} className="flex-none text-text-subtle" />
        </Link>

        <div className="mt-6 hidden gap-2 lg:flex">
          <FavoriteButton eventId={view.id} saved={savedIds.includes(view.id)} loggedIn={persona.viewer !== null} />
          <div className="flex-1">
            {view.myApplication ? <MyApplicationButton status={view.myApplication} /> : <ApplyButton action={view.action} />}
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden">
        <FavoriteButton eventId={view.id} saved={savedIds.includes(view.id)} loggedIn={persona.viewer !== null} />
        <div className="flex-1">
          {view.myApplication ? <MyApplicationButton status={view.myApplication} /> : <ApplyButton action={view.action} />}
        </div>
      </div>
    </main>
    </>
  );
}

function ReasonBox({ reasons }: { reasons: EventDetailView["reasons"] }) {
  const ineligible = reasons.some((r) => r.tone === "ineligible");
  return (
    <div
      className={`mt-3 rounded-button p-3.5 text-sm ${
        ineligible ? "bg-status-ineligible-bg text-status-ineligible-fg" : "bg-status-unknown-bg text-status-unknown-fg"
      }`}
    >
      <p className="font-bold">{ineligible ? "참여할 수 없는 이유" : "확인이 필요한 점"}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {reasons.map((r) => (
          <li key={r.text}>{r.text}</li>
        ))}
      </ul>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="행사 정보를 불러오는 중" className="mx-auto w-full max-w-[960px] animate-pulse lg:grid lg:grid-cols-[360px_1fr] lg:gap-10 lg:px-6 lg:py-8">
      <div className="h-[300px] bg-surface-muted lg:h-[448px] lg:rounded-card" />
      <div className="flex flex-col gap-3 px-4 pt-4 lg:px-0 lg:pt-0">
        <div className="h-6 w-40 rounded-md bg-surface-muted" />
        <div className="h-7 w-64 rounded-md bg-surface-muted" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-10 rounded-md bg-surface-muted" />
        ))}
      </div>
    </div>
  );
}
