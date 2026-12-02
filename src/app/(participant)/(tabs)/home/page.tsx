import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchX, X } from "lucide-react";
import { AdBanner } from "@/components/participant/AdBanner";
import { CollapsedGroup } from "@/components/participant/CollapsedGroup";
import { DeadlineSoonList } from "@/components/participant/DeadlineSoonList";
import { EventPosterCard } from "@/components/participant/EventPosterCard";
import { CategoryChips, RegionMenu } from "@/components/participant/HomeFilters";
import { FilterToggleChip, PersonalFilterCard } from "@/components/participant/PersonalFilterCard";
import { RefreshAt } from "@/components/participant/RefreshAt";
import { homeHref, parseHomeQuery } from "@/lib/participant/home/build-home";
import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import { loadHome } from "@/lib/participant/home/load-home";

export const metadata: Metadata = {
  title: "홈 · MOIT 모잇",
};

export default function HomePage({ searchParams }: PageProps<"/home">) {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pt-3.5 pb-8 lg:px-0 lg:pt-6">
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function HomeContent({ searchParams }: Pick<PageProps<"/home">, "searchParams">) {
  const query = parseHomeQuery(await searchParams);
  const { view, ad, canFilter, summary } = await loadHome(query);

  return (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-8">
      <RefreshAt at={view.nextRefreshAt} />

      <div className="flex min-w-0 flex-1 flex-col gap-3.5 lg:gap-4">
        {ad && <AdBanner ad={ad} />}

        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div>
            <p className="font-display text-[10px] font-bold tracking-[0.12em] text-brand-purple lg:text-xs">MOIT MAGAZINE</p>
            <h1 className="mt-0.5 text-[22px] font-bold whitespace-nowrap lg:text-[28px]">이번 주, 놓치지 마.</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="lg:hidden">
              <FilterToggleChip query={query} basePath="/home" canFilter={canFilter} filterOn={view.filterOn} />
            </span>
            <RegionMenu query={query} />
          </div>
        </div>

        <CategoryChips query={query} />

        {query.q && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-text-muted">
              ‘<b className="text-text">{query.q}</b>’ 검색 결과
            </span>
            <Link
              href={homeHref(query, { q: "" })}
              aria-label="검색어 지우기"
              className="inline-flex h-8 w-8 items-center justify-center rounded-chip hover:bg-surface-muted"
            >
              <X aria-hidden size={16} />
            </Link>
          </div>
        )}

        <section aria-label="행사 목록">
          {view.main.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0">
              {view.main.map((event) => (
                <li key={event.id} className="w-[170px] flex-none snap-start lg:w-auto">
                  <EventPosterCard event={event} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <CollapsedGroup title="확인 필요" events={view.checkNeeded} />
        <CollapsedGroup title="인증 시 참여 가능" events={view.verification} />
        <CollapsedGroup title="선택 조건 확인 필요" events={view.directUnknown} />
        <CollapsedGroup title="참여할 수 없는 행사" events={view.ineligible} />
      </div>

      <aside className="flex flex-col gap-3 lg:w-[300px] lg:flex-none">
        <div className="lg:rounded-card lg:border lg:border-line lg:p-4">
          <DeadlineSoonList items={view.deadlineSoon} />
        </div>
        <PersonalFilterCard query={query} basePath="/home" canFilter={canFilter} filterOn={view.filterOn} summary={summary} />
        <p className="text-xs leading-relaxed text-text-subtle">
          ‘홍보’는 참여 조건을 충족하는 행사에만 붙어요. ‘광고’는 행사와 별개인 제휴 배너예요.
          {isPresentationMode() ? null : " ‘시연용’ 표시는 실제 행사가 아닌 가상 예시 데이터예요."}
        </p>
      </aside>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-line px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-button bg-lavender text-brand-purple">
        <SearchX aria-hidden size={24} />
      </span>
      <p className="font-bold">조건에 맞는 행사가 없어요</p>
      <p className="text-sm text-text-muted">지역이나 카테고리를 바꿔 보세요.</p>
      <Link href="/home" className="mt-1 inline-flex h-11 items-center rounded-button bg-brand-purple px-5 text-sm font-semibold text-surface">
        조건 초기화
      </Link>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="행사를 불러오는 중" className="flex animate-pulse flex-col gap-3.5">
      <div className="h-20 rounded-[14px] bg-surface-muted lg:h-[92px]" />
      <div className="h-12 w-48 rounded-lg bg-surface-muted" />
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-9 w-16 rounded-chip bg-surface-muted" />
        ))}
      </div>
      <div className="flex gap-3 overflow-hidden lg:grid lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[260px] w-[170px] flex-none rounded-xl bg-surface-muted lg:h-[360px] lg:w-auto" />
        ))}
      </div>
    </div>
  );
}
