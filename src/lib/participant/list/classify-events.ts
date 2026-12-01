// 홈·지도 공통: 행사 판정 → 직접 조건 → 묶음 분류 → 묶음 안 정렬 (F1 3~5장).
// 맞춤 필터 ON(로그인·저장 선호)은 Codex 연동 후 saved 조건을 넣어 확장한다.
import {
  classifyForList,
  evaluateEligibility,
  getApplicationLabel,
  getReasonMessage,
  INELIGIBLE_REASONS,
  matchesPreferences,
  sortWithinGroup,
  type EligibilityOutput,
  type MapPin,
  type Preferences,
  type ReasonCode,
  type Viewer,
} from "@/lib/shared/eligibility";
import {
  categoryLabel,
  isCategoryCode,
  isRegionGroupCode,
  regionCodesInGroup,
  regionLabel,
  type CategoryCode,
  type RegionGroupCode,
} from "@/lib/participant/codes";
import { formatEventSchedule, formatFee } from "@/lib/participant/format";
import type { ParticipantEvent, PosterView } from "@/lib/participant/events/types";

/** 화면에서 직접 고른 조건 (URL ?region=&category=&q=) */
export interface ListQuery {
  category: CategoryCode | null;
  region: RegionGroupCode | null;
  q: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

export function parseListQuery(sp: SearchParams): ListQuery {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const category = first(sp.category);
  const region = first(sp.region);
  return {
    category: isCategoryCode(category) ? category : null,
    region: isRegionGroupCode(region) ? region : null,
    q: (first(sp.q) ?? "").trim().slice(0, 50),
  };
}

/** 현재 조건을 유지한 채 일부만 바꾼 URL */
export function listHref(basePath: string, query: ListQuery, patch: Partial<ListQuery>): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.region) params.set("region", next.region);
  if (next.category) params.set("category", next.category);
  if (next.q) params.set("q", next.q);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export interface EventCardView {
  id: string;
  href: string;
  title: string;
  poster: PosterView;
  result: EligibilityOutput["result"];
  applicationLabel: string | null;
  /** 홍보 우대 대상일 때만 '홍보' 라벨 */
  promoted: boolean;
  isDemo: boolean;
  categoryLabel: string;
  schedule: string;
  place: string | null;
  fee: string;
  /** 접힌 묶음에서 보여 줄 이유 */
  reasonText: string | null;
}

export interface ListRow {
  event: ParticipantEvent;
  judged: EligibilityOutput;
  pin: MapPin;
  card: EventCardView;
}

export interface ClassifiedEvents {
  /** 필터 OFF 전체 목록 (홍보 우대 정렬) */
  main: ListRow[];
  /** 선택 조건 확인 필요 (예: 지역을 골랐는데 지역 코드 없음) — 핀 없음 */
  directUnknown: ListRow[];
  /** 참여할 수 없는 행사 (맨 아래 접힘, 회색 핀) */
  ineligible: ListRow[];
  /** 가장 이른 홍보 active_until */
  nextRefreshAt: string | null;
}

/**
 * 필터 OFF 기준 분류. 종료·취소(application = null)와 숨김(주류 기준 미충족), 직접 조건 불일치는 뺀다.
 */
export function classifyEvents(
  events: readonly ParticipantEvent[],
  viewer: Viewer | null,
  query: ListQuery,
  now: number,
): ClassifiedEvents {
  const direct: Preferences = {
    categories: query.category ? [query.category] : undefined,
    regions: query.region ? regionCodesInGroup(query.region) : undefined,
    query: query.q || undefined,
  };

  type Raw = { event: ParticipantEvent; judged: EligibilityOutput; pin: MapPin; directReasons: ReasonCode[] };
  const main: Raw[] = [];
  const directUnknown: Raw[] = [];
  const ineligible: Raw[] = [];

  for (const event of events) {
    const judged = evaluateEligibility(event, viewer, now);
    if (judged.application === null) continue; // 종료·취소 자동 제외

    const directOut = matchesPreferences(
      { ...event, searchTexts: [event.title, event.organizer_name, event.venue_name] },
      direct,
    );
    const { group, pin } = classifyForList({
      eligibility: judged,
      direct: directOut,
      saved: { match: "match" },
      filterOn: false,
    });
    const raw = { event, judged, pin, directReasons: directOut.reasons };
    if (group === "all") main.push(raw);
    else if (group === "direct_unknown") directUnknown.push(raw);
    else if (group === "ineligible") ineligible.push(raw);
  }

  const sorted = sortWithinGroup(
    main.map((r) => ({
      id: r.event.id,
      start_at: r.event.start_at,
      result: r.judged.result,
      application: r.judged.application,
      promotion: r.event.promotion,
      raw: r,
    })),
    { now, group: "all", promotionEnabled: true },
  );
  const promoted = new Set(sorted.promotedIds);

  const toRow = (r: Raw, reasonText: string | null): ListRow => ({
    event: r.event,
    judged: r.judged,
    pin: r.pin,
    card: toCard(r.event, r.judged, promoted.has(r.event.id), reasonText),
  });

  return {
    main: sorted.items.map((i) => toRow(i.raw, null)),
    directUnknown: directUnknown.map((r) => toRow(r, firstMessage(r.directReasons))),
    ineligible: ineligible.map((r) => toRow(r, firstMessage(r.judged.reasons, INELIGIBLE_REASONS))),
    nextRefreshAt: sorted.nextRefreshAt,
  };
}

function toCard(
  event: ParticipantEvent,
  judged: EligibilityOutput,
  promoted: boolean,
  reasonText: string | null,
): EventCardView {
  return {
    id: event.id,
    href: `/events/${event.id}`,
    title: event.title,
    poster: event.poster,
    result: judged.result,
    applicationLabel: judged.application
      ? getApplicationLabel(judged.application, {
          method: event.application_method,
          applicationStartAt: event.application_start_at,
        })
      : null,
    promoted,
    isDemo: event.is_demo,
    categoryLabel: categoryLabel(event.category),
    schedule: formatEventSchedule(event),
    place: regionLabel(event.region_code),
    fee: formatFee(event.fee),
    reasonText,
  };
}

function firstMessage(codes: ReasonCode[], only?: ReadonlySet<ReasonCode>): string | null {
  for (const code of codes) {
    if (only && !only.has(code)) continue;
    const msg = getReasonMessage(code);
    if (msg) return msg;
  }
  return null;
}
