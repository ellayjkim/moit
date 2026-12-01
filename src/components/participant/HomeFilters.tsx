import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { CATEGORIES, REGION_GROUPS, regionGroupLabel } from "@/lib/participant/codes";
import { listHref, type ListQuery } from "@/lib/participant/list/classify-events";

const chip =
  "relative inline-flex h-9 flex-none items-center gap-1 rounded-chip px-4 text-sm font-semibold whitespace-nowrap " +
  // 시각 높이 36px, 실제 터치 영역 44px 이상
  "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']";
const chipOff = "border border-line bg-surface text-text";
const chipOn = "border border-charcoal bg-brand-lime text-charcoal";

/** 지역(권역) 선택. JS 없이 동작하도록 details + 링크로 만든다. */
export function RegionMenu({ query, basePath = "/home" }: { query: ListQuery; basePath?: string }) {
  const options = [{ code: null, label: "전체 지역" }, ...REGION_GROUPS];
  return (
    <details className="group relative">
      <summary className={`${chip} ${chipOff} h-8 cursor-pointer list-none px-3 text-[13px] [&::-webkit-details-marker]:hidden`}>
        {regionGroupLabel(query.region)}
        <ChevronDown aria-hidden size={14} className="transition-transform group-open:rotate-180" />
      </summary>
      <ul className="absolute right-0 z-20 mt-2 w-44 rounded-button border border-line bg-surface p-1 shadow-lg">
        {options.map((o) => {
          const selected = query.region === o.code;
          return (
            <li key={o.code ?? "all"}>
              <Link
                href={listHref(basePath, query, { region: o.code })}
                aria-current={selected ? "true" : undefined}
                className="flex h-11 items-center justify-between rounded-lg px-3 text-sm hover:bg-surface-muted"
              >
                {o.label}
                {selected && <Check aria-hidden size={16} className="text-brand-purple" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** 카테고리 칩 (직접 조건 — 항상 적용) */
export function CategoryChips({ query, basePath = "/home" }: { query: ListQuery; basePath?: string }) {
  const options = [{ code: null, label: "전체" }, ...CATEGORIES];
  return (
    <nav aria-label="카테고리" className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <ul className="flex gap-1.5">
        {options.map((o) => {
          const selected = query.category === o.code;
          return (
            <li key={o.code ?? "all"}>
              <Link
                href={listHref(basePath, query, { category: o.code })}
                aria-current={selected ? "true" : undefined}
                className={`${chip} ${selected ? chipOn : chipOff}`}
              >
                {o.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
