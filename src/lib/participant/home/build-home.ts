// 홈(매거진) 화면 뷰 모델. 서버에서 판정한 뒤 화면에 필요한 값만 넘긴다(생년월일 등은 넘기지 않음).
import { toMs } from "@/lib/shared/event-state/kst";
import {
  classifyForList,
  evaluateEligibility,
  getApplicationLabel,
  getReasonMessage,
  INELIGIBLE_REASONS,
  matchesPreferences,
  sortWithinGroup,
  type ApplicationState,
  type EligibilityResult,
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
import { daysUntil, formatDday, formatDeadline, formatEventSchedule, formatFee } from "@/lib/participant/format";
import type { ParticipantEvent, PosterView } from "@/lib/participant/events/types";

export interface HomeQuery {
  category: CategoryCode | null;
  region: RegionGroupCode | null;
  q: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

export function parseHomeQuery(sp: SearchParams): HomeQuery {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const category = first(sp.category);
  const region = first(sp.region);
  return {
    category: isCategoryCode(category) ? category : null,
    region: isRegionGroupCode(region) ? region : null,
    q: (first(sp.q) ?? "").trim().slice(0, 50),
  };
}

/** 현재 조건을 유지한 채 일부만 바꾼 홈 URL */
export function homeHref(query: HomeQuery, patch: Partial<HomeQuery>): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.region) params.set("region", next.region);
  if (next.category) params.set("category", next.category);
  if (next.q) params.set("q", next.q);
  const qs = params.toString();
  return qs ? `/home?${qs}` : "/home";
}

export interface EventCardView {
  id: string;
  href: string;
  title: string;
  poster: PosterView;
  result: EligibilityResult;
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

export interface DeadlineItemView {
  id: string;
  href: string;
  title: string;
  dday: string;
  deadlineText: string;
  capacityText: string | null;
}

export interface HomeView {
  main: EventCardView[];
  /** 지역을 골랐는데 지역 코드가 없는 행사 등 (F1 5장 순서 4) */
  directUnknown: EventCardView[];
  /** 참여할 수 없는 행사 (필터 OFF, 맨 아래 접힘) */
  ineligible: EventCardView[];
  deadlineSoon: DeadlineItemView[];
  /** 가장 이른 홍보 active_until. 이 시각 이후 다시 조회한다. */
  nextRefreshAt: string | null;
}

/** 마감 임박으로 보여 줄 기간(일) */
export const DEADLINE_SOON_DAYS = 7;

/**
 * 홈은 맞춤 필터 OFF 기준이다(로그인·저장 선호 준비 전).
 * 직접 고른 카테고리·지역·검색어는 항상 적용한다(D9).
 */
export function buildHomeView(
  events: readonly ParticipantEvent[],
  viewer: Viewer | null,
  query: HomeQuery,
  now: number,
): HomeView {
  const direct: Preferences = {
    categories: query.category ? [query.category] : undefined,
    regions: query.region ? regionCodesInGroup(query.region) : undefined,
    query: query.q || undefined,
  };

  type Row = {
    event: ParticipantEvent;
    result: EligibilityResult;
    reasons: ReasonCode[];
    application: ApplicationState | null;
    directReasons: ReasonCode[];
  };
  const main: Row[] = [];
  const directUnknown: Row[] = [];
  const ineligible: Row[] = [];

  for (const event of events) {
    const judged = evaluateEligibility(event, viewer, now);
    // 종료·취소 행사는 자동 제외
    if (judged.application === null) continue;

    const directOut = matchesPreferences(
      { ...event, searchTexts: [event.title, event.organizer_name, event.venue_name] },
      direct,
    );
    const { group } = classifyForList({
      eligibility: judged,
      direct: directOut,
      saved: { match: "match" },
      filterOn: false,
    });
    const row: Row = {
      event,
      result: judged.result,
      reasons: judged.reasons,
      application: judged.application,
      directReasons: directOut.reasons,
    };
    if (group === "all") main.push(row);
    else if (group === "direct_unknown") directUnknown.push(row);
    else if (group === "ineligible") ineligible.push(row);
  }

  const sorted = sortWithinGroup(
    main.map((r) => ({
      id: r.event.id,
      start_at: r.event.start_at,
      result: r.result,
      application: r.application,
      promotion: r.event.promotion,
      row: r,
    })),
    { now, group: "all", promotionEnabled: true },
  );
  const promoted = new Set(sorted.promotedIds);

  const toCard = (r: Row, reasonText: string | null = null): EventCardView => ({
    id: r.event.id,
    href: `/events/${r.event.id}`,
    title: r.event.title,
    poster: r.event.poster,
    result: r.result,
    applicationLabel: r.application
      ? getApplicationLabel(r.application, {
          method: r.event.application_method,
          applicationStartAt: r.event.application_start_at,
        })
      : null,
    promoted: promoted.has(r.event.id),
    isDemo: r.event.is_demo,
    categoryLabel: categoryLabel(r.event.category),
    schedule: formatEventSchedule(r.event),
    place: regionLabel(r.event.region_code),
    fee: formatFee(r.event.fee),
    reasonText,
  });

  const firstMessage = (codes: ReasonCode[], only?: ReadonlySet<ReasonCode>) => {
    for (const code of codes) {
      if (only && !only.has(code)) continue;
      const msg = getReasonMessage(code, { organizerMinAge: null });
      if (msg) return msg;
    }
    return null;
  };

  return {
    main: sorted.items.map((i) => toCard(i.row)),
    directUnknown: directUnknown.map((r) => toCard(r, firstMessage(r.directReasons))),
    ineligible: ineligible.map((r) => toCard(r, firstMessage(r.reasons, INELIGIBLE_REASONS))),
    deadlineSoon: buildDeadlineSoon(main, now),
    nextRefreshAt: sorted.nextRefreshAt,
  };
}

function buildDeadlineSoon(
  rows: ReadonlyArray<{ event: ParticipantEvent; application: ApplicationState | null }>,
  now: number,
): DeadlineItemView[] {
  return rows
    .flatMap(({ event, application }) => {
      if (application !== "open" || !event.application_deadline) return [];
      const deadline = toMs(event.application_deadline);
      if (deadline === null) return [];
      const days = daysUntil(deadline, now, event.application_deadline_is_date_only);
      if (days > DEADLINE_SOON_DAYS) return [];
      return [{ event, deadline, days }];
    })
    .sort((a, b) => a.deadline - b.deadline || (a.event.id < b.event.id ? -1 : 1))
    .slice(0, 3)
    .map(({ event, days }) => ({
      id: event.id,
      href: `/events/${event.id}`,
      title: event.title,
      dday: formatDday(days),
      deadlineText: formatDeadline(event.application_deadline!, event.application_deadline_is_date_only),
      capacityText: capacityText(event),
    }));
}

function capacityText(event: ParticipantEvent): string | null {
  if (event.application_channel !== "internal") return null;
  if (event.capacity_limit === null || event.current_count === null) return null;
  return `잔여 ${Math.max(0, event.capacity_limit - event.current_count)}명`;
}
