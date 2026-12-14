// 홈(매거진) 화면 뷰 모델. 서버에서 판정한 뒤 화면에 필요한 값만 넘긴다(생년월일 등은 넘기지 않음).
import { toMs } from "@/lib/shared/event-state/kst";
import type { ApplicationState, Preferences, Viewer } from "@/lib/shared/eligibility";
import { daysUntil, formatDday, formatDeadline } from "@/lib/participant/format";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import {
  classifyEvents,
  listHref,
  parseListQuery,
  type EventCardView,
  type ListQuery,
} from "@/lib/participant/list/classify-events";

export type { EventCardView };
export type HomeQuery = ListQuery;
export const parseHomeQuery = parseListQuery;

/** 현재 조건을 유지한 채 일부만 바꾼 홈 URL */
export function homeHref(query: HomeQuery, patch: Partial<HomeQuery>): string {
  return listHref("/home", query, patch);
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
  /** 실제로 적용된 맞춤 필터 상태 */
  filterOn: boolean;
  /** OFF: 전체 목록, ON: 참여 가능 */
  main: EventCardView[];
  /** ON: 확인 필요 (접힘) */
  checkNeeded: EventCardView[];
  /** ON: 인증 시 참여 가능 (접힘) */
  verification: EventCardView[];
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
 * 직접 고른 카테고리·지역·검색어는 항상, 저장 선호는 맞춤 필터 ON일 때만 적용한다(D9).
 */
export function buildHomeView(
  events: readonly ParticipantEvent[],
  viewer: Viewer | null,
  query: HomeQuery,
  now: number,
  saved: Preferences | null = null,
): HomeView {
  const c = classifyEvents(events, viewer, query, now, saved);
  return {
    filterOn: c.filterOn,
    main: c.main.map((r) => r.card),
    checkNeeded: c.checkNeeded.map((r) => r.card),
    verification: c.verification.map((r) => r.card),
    directUnknown: c.directUnknown.map((r) => r.card),
    ineligible: c.ineligible.map((r) => r.card),
    deadlineSoon: buildDeadlineSoon(
      c.main.map((r) => ({ event: r.event, application: r.judged.application })),
      now,
    ),
    nextRefreshAt: c.nextRefreshAt,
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
