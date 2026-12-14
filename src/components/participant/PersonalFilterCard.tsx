import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { listHref, type ListQuery } from "@/lib/participant/list/classify-events";

export interface FilterSummary {
  interests: string[];
  regions: string[];
  budget: string;
}

/** 적용 중인 저장 조건을 칩 문구로 */
export function summaryChips(summary: FilterSummary | null): string[] {
  if (!summary) return [];
  const chips = [summary.interests.join("·"), summary.regions.join("·")].filter(Boolean);
  if (summary.budget !== "설정 안 함") chips.push(summary.budget);
  return chips;
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative h-7 w-12 flex-none rounded-chip transition-colors after:absolute after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-surface after:transition-all after:content-[''] ${
        on ? "bg-brand-purple after:left-6" : "bg-line after:left-1"
      }`}
    />
  );
}

/**
 * 개인 맞춤 필터 카드 (홈 오른쪽). ON이면 내 참여 자격 + 저장한 조건으로 거른다(F1 5장).
 * 비로그인은 켤 수 없다.
 */
export function PersonalFilterCard({
  query,
  basePath,
  canFilter,
  filterOn,
  summary,
}: {
  query: ListQuery;
  basePath: string;
  canFilter: boolean;
  filterOn: boolean;
  summary: FilterSummary | null;
}) {
  const chips = summaryChips(summary);
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-purple-deep">개인 맞춤 필터 {filterOn ? "켜짐" : ""}</p>
          <p className="mt-1 text-xs text-text-muted">
            {!canFilter
              ? "로그인하면 내 참여 조건에 맞는 행사만 볼 수 있어요."
              : filterOn
                ? "내 참여 자격과 저장한 조건으로 걸러 보고 있어요."
                : "켜면 내 참여 조건에 맞는 행사만 보여 줘요."}
          </p>
        </div>
        <Switch on={filterOn} />
      </div>
      {canFilter && chips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="inline-flex h-7 items-center rounded-chip bg-surface px-2.5 text-xs font-semibold text-brand-purple-deep">
              {c}
            </span>
          ))}
        </div>
      )}
    </>
  );
  const box = "block rounded-card bg-lavender p-4";
  if (!canFilter) {
    return (
      <section role="switch" aria-checked="false" aria-disabled="true" aria-label="개인 맞춤 필터 (로그인 후 사용 가능)" className={box}>
        {body}
      </section>
    );
  }
  return (
    <Link
      href={listHref(basePath, query, { filterOn: !filterOn })}
      role="switch"
      aria-checked={filterOn}
      aria-label={`개인 맞춤 필터 ${filterOn ? "끄기" : "켜기"}`}
      className={`${box} hover:ring-1 hover:ring-brand-purple`}
    >
      {body}
    </Link>
  );
}

/** 상단 툴바용 맞춤 필터 칩 (모바일 홈·지도) */
export function FilterToggleChip({
  query,
  basePath,
  canFilter,
  filterOn,
}: {
  query: ListQuery;
  basePath: string;
  canFilter: boolean;
  filterOn: boolean;
}) {
  const style = `inline-flex h-8 flex-none items-center gap-1 rounded-chip px-3 text-[13px] font-semibold whitespace-nowrap ${
    filterOn ? "border border-charcoal bg-brand-lime text-charcoal" : "border border-line bg-surface text-text"
  }`;
  if (!canFilter) {
    return (
      <span aria-disabled="true" title="로그인 후 사용할 수 있어요" className={`${style} text-text-disabled`}>
        <SlidersHorizontal aria-hidden size={14} />
        맞춤 필터
      </span>
    );
  }
  return (
    <Link
      href={listHref(basePath, query, { filterOn: !filterOn })}
      role="switch"
      aria-checked={filterOn}
      className={style}
    >
      <SlidersHorizontal aria-hidden size={14} />
      맞춤 필터{filterOn ? " 켜짐" : ""}
    </Link>
  );
}
