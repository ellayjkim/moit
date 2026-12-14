import type { Metadata } from "next";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { CategoryChips, RegionMenu } from "@/components/participant/HomeFilters";
import { FilterToggleChip, summaryChips } from "@/components/participant/PersonalFilterCard";
import { MapExplorer } from "@/components/participant/map/MapExplorer";
import { RefreshAt } from "@/components/participant/RefreshAt";
import { parseListQuery } from "@/lib/participant/list/classify-events";
import { loadMap } from "@/lib/participant/map/load-map";

export const metadata: Metadata = {
  title: "MOIT 모잇 — 내 주변 참여 가능한 대학생 행사",
};

// 지도 화면 높이: 화면 전체 − 헤더 − 하단 탭(모바일) / − 헤더(PC)
const FRAME =
  "h-[calc(100dvh-3.5rem-4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-4rem-env(safe-area-inset-top))]";

export default function MapPage({ searchParams }: PageProps<"/">) {
  return (
    <div className={`flex flex-col ${FRAME}`}>
      <Suspense fallback={<div className="flex-1 animate-pulse bg-surface-muted" aria-label="지도를 준비하는 중" />}>
        <MapContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MapContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const query = parseListQuery(await searchParams);
  const { view, canFilter, summary, loggedIn } = await loadMap(query);

  return (
    <>
      <RefreshAt at={view.nextRefreshAt} />
      <h1 className="sr-only">지도에서 행사 찾기</h1>
      <div className="flex-none border-b border-line px-4 pt-3 pb-2 lg:flex lg:items-center lg:gap-3 lg:px-5">
        <div className="flex items-center gap-2 lg:contents">
          <form action="/" role="search" className="flex-1 lg:hidden">
            {query.region && <input type="hidden" name="region" value={query.region} />}
            {query.category && <input type="hidden" name="category" value={query.category} />}
            {query.filterOn && <input type="hidden" name="filter" value="on" />}
            <label className="flex h-11 items-center gap-2 rounded-button bg-surface-muted px-3 text-text-subtle">
              <Search aria-hidden size={18} />
              <span className="sr-only">행사 검색</span>
              <input
                name="q"
                type="search"
                defaultValue={query.q}
                placeholder="행사명, 주최, 장소 검색"
                className="w-full bg-transparent text-text outline-none placeholder:text-text-subtle"
              />
            </label>
          </form>
          <RegionMenu query={query} basePath="/" />
        </div>
        <div className="mt-2 flex min-w-0 items-center gap-1.5 lg:mt-0 lg:flex-1">
          <FilterToggleChip query={query} basePath="/" canFilter={canFilter} filterOn={view.filterOn} />
          <div className="min-w-0 flex-1 [&>nav]:mx-0 [&>nav]:px-0">
            <CategoryChips query={query} basePath="/" />
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <MapExplorer
          items={view.items}
          center={view.center}
          zoom={view.zoom}
          keyId={process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID || null}
          withoutCoordinates={view.withoutCoordinates}
          filterChips={view.filterOn ? summaryChips(summary) : null}
          loggedIn={loggedIn}
        />
      </div>
    </>
  );
}
