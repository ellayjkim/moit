// 현재 위치 기준 거리 (위치 기반 탐색). 순수 함수 — 클라이언트에서만 쓴다.
// 현재 위치는 동의를 받아 화면에서 거리 계산에만 쓰고 서버로 보내거나 저장하지 않는다(DEVELOPMENT_RULES 7장).
import type { LatLngLiteral } from "./build-map";

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** 두 지점 사이 직선거리(미터, 하버사인) */
export function distanceMeters(a: LatLngLiteral, b: LatLngLiteral): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 50m 단위 '350m', 1km부터 '1.2km', 10km부터 '12km' */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(50, Math.round(meters / 50) * 50)}m`;
  if (meters < 10_000) return `${(Math.round(meters / 100) / 10).toFixed(1).replace(/\.0$/, "")}km`;
  return `${Math.round(meters / 1000)}km`;
}

export type ListSort = "recommended" | "nearest";

/**
 * 가까운 순: 같은 묶음(참여 가능·확인 필요 등) 안에서만 거리순으로 바꾼다. 묶음 순서와 홍보 표시는 그대로,
 * 거리가 같으면 원래(추천) 순서를 지킨다.
 */
export function sortItems<T extends { lat: number; lng: number }>(items: readonly T[], sort: ListSort, here: LatLngLiteral | null): T[] {
  if (sort !== "nearest" || !here) return [...items];
  return items
    .map((item, index) => ({ item, index, d: distanceMeters(here, item) }))
    .sort((a, b) => a.d - b.d || a.index - b.index)
    .map((x) => x.item);
}
