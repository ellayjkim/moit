// 홈·지도 공통: 행사 판정 → 직접 조건 → 묶음 분류 → 묶음 안 정렬 (F1 3~5장).
// 맞춤 필터 ON이면 저장 선호(saved)도 적용한다(D9: 직접 조건은 항상, 저장 조건은 ON에서만).
import {
  classifyForList,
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
import { judgeEvent } from "@/lib/participant/events/judge";
import { dataLabelOf, type ParticipantEvent, type PosterView } from "@/lib/participant/events/types";

/** 화면에서 직접 고른 조건 (URL ?region=&category=&q=) */
export interface ListQuery {
  category: CategoryCode | null;
  region: RegionGroupCode | null;
  q: string;
  /** 개인 맞춤 필터 ON (?filter=on). 로그인 이용자에게만 적용된다. */
  filterOn: boolean;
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
    filterOn: first(sp.filter) === "on",
  };
}

/** 현재 조건을 유지한 채 일부만 바꾼 URL */
export function listHref(basePath: string, query: ListQuery, patch: Partial<ListQuery>): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.region) params.set("region", next.region);
  if (next.category) params.set("category", next.category);
  if (next.q) params.set("q", next.q);
  if (next.filterOn) params.set("filter", "on");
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
  /** '시연용' / '내부 확인용' 배지 문구 */
  dataLabel: string | null;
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
  /** 실제로 적용된 맞춤 필터 상태 (저장 선호가 있는 로그인 이용자만 ON) */
  filterOn: boolean;
  /** OFF: 전체 목록(판정 배지), ON: 참여 가능 — 홍보 우대 정렬 */
  main: ListRow[];
  /** ON: 확인 필요 (참여 조건 또는 내 조건 미확인, 접힘) */
  checkNeeded: ListRow[];
  /** ON: 인증 시 참여 가능 (접힘) */
  verification: ListRow[];
  /** 선택 조건 확인 필요 (예: 지역을 골랐는데 지역 코드 없음) — 핀 없음 */
  directUnknown: ListRow[];
  /** 참여할 수 없는 행사 (맨 아래 접힘, 회색 핀) */
  ineligible: ListRow[];
  /** 가장 이른 홍보 active_until */
  nextRefreshAt: string | null;
}

/**
 * 목록·지도 분류 (F1 5장). 종료·취소(application = null)와 숨김(주류 기준 미충족), 직접 조건 불일치는 뺀다.
 * saved: 로그인 이용자의 저장 선호. 없으면(비로그인) 맞춤 필터를 켤 수 없다.
 */
export function classifyEvents(
  events: readonly ParticipantEvent[],
  viewer: Viewer | null,
  query: ListQuery,
  now: number,
  saved: Preferences | null = null,
): ClassifiedEvents {
  const filterOn = query.filterOn && viewer !== null && saved !== null;
  const direct: Preferences = {
    categories: query.category ? [query.category] : undefined,
    regions: query.region ? regionCodesInGroup(query.region) : undefined,
    query: query.q || undefined,
  };

  type Raw = {
    event: ParticipantEvent;
    judged: EligibilityOutput;
    pin: MapPin;
    directReasons: ReasonCode[];
    savedReasons: ReasonCode[];
    checkKind?: "eligibility" | "preference";
  };
  const main: Raw[] = [];
  const checkNeeded: Raw[] = [];
  const verification: Raw[] = [];
  const directUnknown: Raw[] = [];
  const ineligible: Raw[] = [];

  for (const event of events) {
    const judged = judgeEvent(event, viewer, now);
    if (judged.application === null) continue; // 종료·취소 자동 제외

    const target = { ...event, searchTexts: [event.title, event.organizer_name, event.venue_name] };
    const directOut = matchesPreferences(target, direct);
    const savedOut = filterOn && saved ? matchesPreferences(target, saved) : { match: "match" as const, reasons: [] };
    const { group, pin, checkKind } = classifyForList({
      eligibility: judged,
      direct: directOut,
      saved: savedOut,
      filterOn,
    });
    const raw: Raw = { event, judged, pin, directReasons: directOut.reasons, savedReasons: savedOut.reasons, checkKind };
    if (group === "all" || group === "eligible") main.push(raw);
    else if (group === "check_needed") checkNeeded.push(raw);
    else if (group === "needs_verification") verification.push(raw);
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
    { now, group: filterOn ? "eligible" : "all", promotionEnabled: true },
  );
  const promoted = new Set(sorted.promotedIds);

  const toRow = (r: Raw, reasonText: string | null): ListRow => ({
    event: r.event,
    judged: r.judged,
    pin: r.pin,
    card: toCard(r.event, r.judged, promoted.has(r.event.id), reasonText),
  });

  const byStart = (a: Raw, b: Raw) =>
    (toMsOrMax(a.event.start_at) - toMsOrMax(b.event.start_at)) || (a.event.id < b.event.id ? -1 : 1);

  return {
    filterOn,
    main: sorted.items.map((i) => toRow(i.raw, null)),
    checkNeeded: checkNeeded.sort(byStart).map((r) => toRow(r, checkReason(r))),
    verification: verification.sort(byStart).map((r) => toRow(r, firstMessage(r.judged.reasons))),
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
    isDemo: dataLabelOf(event) !== null,
    dataLabel: dataLabelOf(event),
    categoryLabel: categoryLabel(event.category),
    schedule: formatEventSchedule(event),
    place: regionLabel(event.region_code),
    fee: formatFee(event.fee),
    reasonText,
  };
}

/** 확인 필요 묶음 문구: 참여 조건 미확인과 내 조건 미확인을 구분한다(회신 1-5). */
function checkReason(r: { judged: EligibilityOutput; savedReasons: ReasonCode[]; checkKind?: "eligibility" | "preference" }) {
  if (r.checkKind === "preference") {
    const detail = firstMessage(r.savedReasons);
    return `내 조건과 맞는지 확인 필요${detail ? ` · ${detail}` : ""}`;
  }
  const detail = firstMessage(r.judged.reasons);
  return `참여 조건 확인 필요${detail ? ` · ${detail}` : ""}`;
}

function toMsOrMax(iso: string | null): number {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}

function firstMessage(codes: ReasonCode[], only?: ReadonlySet<ReasonCode>): string | null {
  for (const code of codes) {
    if (only && !only.has(code)) continue;
    const msg = getReasonMessage(code);
    if (msg) return msg;
  }
  return null;
}
