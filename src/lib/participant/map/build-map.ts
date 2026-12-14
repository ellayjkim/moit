// 지도 화면 뷰 모델. 서버에서 판정한 뒤 핀·목록·미리보기에 필요한 값만 넘긴다.
import type { MapPin, Preferences, Viewer } from "@/lib/shared/eligibility";
import type { RegionGroupCode } from "@/lib/participant/codes";
import { buildEventDetailView, type EventDetailView } from "@/lib/participant/events/build-detail";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import {
  classifyEvents,
  listHref,
  type EventCardView,
  type ListQuery,
  type ListRow,
} from "@/lib/participant/list/classify-events";

export type MapGroup = "main" | "check_needed" | "verification" | "direct_unknown" | "ineligible";

export interface MapItemView {
  id: string;
  lat: number;
  lng: number;
  group: MapGroup;
  /** none = 목록에만 (선택 조건 확인 필요) */
  pin: MapPin;
  card: EventCardView;
  detail: EventDetailView;
  /** 관심 저장 여부 */
  saved: boolean;
}

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface MapView {
  filterOn: boolean;
  /** 목록 순서: 전체·참여 가능(홍보 우대 정렬) → 확인 필요 → 인증 시 참여 가능 → 선택 조건 확인 필요 → 참여할 수 없는 행사 */
  items: MapItemView[];
  /** 좌표가 없어 지도에 표시하지 못한 행사 수 */
  withoutCoordinates: number;
  center: LatLngLiteral;
  zoom: number;
  nextRefreshAt: string | null;
}

/** 초기 지역(신촌·홍대) 중심 — 시연 기준 */
export const DEFAULT_CENTER: LatLngLiteral = { lat: 37.5578, lng: 126.9345 };
const REGION_CENTERS: Partial<Record<RegionGroupCode, LatLngLiteral>> = {
  sinchon_area: { lat: 37.5585, lng: 126.9405 },
  hongdae_area: { lat: 37.5565, lng: 126.9235 },
};

export function mapHref(query: ListQuery, patch: Partial<ListQuery>): string {
  return listHref("/", query, patch);
}

export function buildMapView(
  events: readonly ParticipantEvent[],
  viewer: Viewer | null,
  query: ListQuery,
  now: number,
  saved: Preferences | null = null,
  savedIds: readonly string[] = [],
): MapView {
  const c = classifyEvents(events, viewer, query, now, saved);
  let withoutCoordinates = 0;

  const toItems = (rows: ListRow[], group: MapGroup): MapItemView[] =>
    rows.flatMap((row) => {
      const { latitude: lat, longitude: lng } = row.event;
      // 좌표가 없는 행사는 핀을 만들지 않고, 지도 범위 목록에도 넣지 않는다.
      if (lat === null || lng === null) {
        withoutCoordinates += 1;
        return [];
      }
      const detail = buildEventDetailView(row.event, viewer, now);
      if (!detail) return [];
      return [{ id: row.event.id, lat, lng, group, pin: row.pin, card: row.card, detail, saved: savedIds.includes(row.event.id) }];
    });

  const items = [
    ...toItems(c.main, "main"),
    ...toItems(c.checkNeeded, "check_needed"),
    ...toItems(c.verification, "verification"),
    ...toItems(c.directUnknown, "direct_unknown"),
    ...toItems(c.ineligible, "ineligible"),
  ];

  const regionCenter = query.region ? REGION_CENTERS[query.region] : undefined;
  return {
    filterOn: c.filterOn,
    items,
    withoutCoordinates,
    center: regionCenter ?? DEFAULT_CENTER,
    zoom: regionCenter ? 15 : 14,
    nextRefreshAt: c.nextRefreshAt,
  };
}
