import { toMs } from "@/lib/shared/event-state/kst";
import type { ListGroup } from "./classify";
import type { ApplicationState, EligibilityOutput, Promotion } from "./types";

export interface SortableEvent {
  id: string;
  start_at: string | null;
  result: EligibilityOutput["result"];
  application: ApplicationState | null;
  promotion: Promotion | null;
}

export interface SortOptions {
  now: number;
  group: ListGroup;
  /** 홈 카테고리 목록과 지도 하단 목록에서만 true */
  promotionEnabled: boolean;
}

export interface SortResult<T> {
  items: T[];
  /** 우대한 행사 id ('홍보' 라벨 표시에도 쓴다) */
  promotedIds: string[];
  /** 가장 이른 active_until. 이 시각에 다시 정렬하거나 다시 조회한다. 없으면 null. */
  nextRefreshAt: string | null;
}

const BOOSTABLE_GROUPS: ReadonlySet<ListGroup> = new Set(["eligible", "all"]);
const BOOSTABLE_APPLICATIONS: ReadonlySet<ApplicationState | null> = new Set([
  "open",
  "not_open_yet",
  "not_required",
]);

/** 홍보 우대 대상인지 (F1 5-1, D7) */
export function isPromotionBoosted(item: SortableEvent, opts: SortOptions): boolean {
  if (!opts.promotionEnabled || !BOOSTABLE_GROUPS.has(opts.group)) return false;
  if (item.result !== "eligible" || !BOOSTABLE_APPLICATIONS.has(item.application)) return false;
  const promo = item.promotion;
  if (!promo?.active) return false;
  const until = toMs(promo.active_until);
  return until !== null && opts.now < until;
}

/**
 * 묶음 안 정렬 (F1 5-1).
 * 우대 행사를 promoted_at 최신순으로 먼저, 그다음 일반 행사를 start_at 오름차순(없으면 맨 뒤), 동률은 id.
 */
export function sortWithinGroup<T extends SortableEvent>(items: readonly T[], opts: SortOptions): SortResult<T> {
  const boosted: T[] = [];
  const normal: T[] = [];
  for (const item of items) (isPromotionBoosted(item, opts) ? boosted : normal).push(item);

  boosted.sort(
    (a, b) =>
      compareNullableDesc(toMs(a.promotion?.promoted_at), toMs(b.promotion?.promoted_at)) ||
      compareId(a, b),
  );
  normal.sort((a, b) => compareNullableAsc(toMs(a.start_at), toMs(b.start_at)) || compareId(a, b));

  let next: number | null = null;
  for (const item of items) {
    if (!item.promotion?.active) continue;
    const until = toMs(item.promotion.active_until);
    if (until !== null && until > opts.now && (next === null || until < next)) next = until;
  }

  return {
    items: [...boosted, ...normal],
    promotedIds: boosted.map((item) => item.id),
    nextRefreshAt: next === null ? null : new Date(next).toISOString(),
  };
}

function compareNullableAsc(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function compareNullableDesc(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

function compareId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
