// NAVER Maps JavaScript API v3 — 이 프로젝트에서 쓰는 부분만 최소한으로 타입을 적는다.
// (타입 패키지 설치 대신. 문서: https://navermaps.github.io/maps.js.ncp/docs/)
import type { MapPin } from "@/lib/shared/eligibility";

export interface NaverLatLng {
  lat(): number;
  lng(): number;
}

export interface NaverBounds {
  hasLatLng(latlng: NaverLatLng): boolean;
}

export interface NaverMap {
  getBounds(): NaverBounds;
  panTo(coord: NaverLatLng): void;
  /** 픽셀만큼 지도를 이동 */
  panBy(offset: { x: number; y: number }): void;
  setCenter(coord: NaverLatLng): void;
  setZoom(zoom: number): void;
  destroy?(): void;
}

export interface NaverMarker {
  setIcon(icon: NaverHtmlIcon): void;
  setZIndex(z: number): void;
  setMap(map: NaverMap | null): void;
  getPosition(): NaverLatLng;
}

export interface NaverHtmlIcon {
  content: string;
  size: { width: number; height: number };
  /** HTML 아이콘의 기준점 기본값은 왼쪽 위(0,0)라서 핀 끝(아래 가운데)을 직접 지정한다. */
  anchor: { x: number; y: number };
}

export interface NaverMapsNamespace {
  Map: new (
    el: HTMLElement,
    options: { center: NaverLatLng; zoom: number; zoomControl?: boolean; scaleControl?: boolean; logoControlOptions?: unknown },
  ) => NaverMap;
  LatLng: new (lat: number, lng: number) => NaverLatLng;
  Marker: new (options: {
    map: NaverMap;
    position: NaverLatLng;
    icon: NaverHtmlIcon;
    title?: string;
    zIndex?: number;
  }) => NaverMarker;
  Event: {
    addListener(target: unknown, event: string, listener: (...args: unknown[]) => void): unknown;
    removeListener(listener: unknown): void;
  };
}

declare global {
  interface Window {
    naver?: { maps?: NaverMapsNamespace };
    navermap_authFailure?: () => void;
  }
}

export function getNaverMaps(): NaverMapsNamespace | null {
  return typeof window !== "undefined" ? (window.naver?.maps ?? null) : null;
}

export function naverMapsScriptUrl(keyId: string): string {
  return `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(keyId)}`;
}

/**
 * 판정 핀 SVG (UI_GUIDE 4장). 색은 globals.css 토큰을 CSS 변수로 쓴다.
 * 선택된 핀은 라임 + 차콜 외곽선, 조금 크게. 홍보로 핀을 우대하지 않는다.
 */
export function pinIcon(pin: Exclude<MapPin, "none">, selected: boolean, label: string): NaverHtmlIcon {
  const w = selected ? 36 : 30;
  const h = selected ? 46 : 38;
  const purple = "var(--color-brand-purple)";
  let body: string;
  let inner: string;
  if (selected) {
    body = `fill:var(--color-brand-lime);stroke:var(--color-charcoal);stroke-width:2`;
    inner = `<circle cx="15" cy="15" r="5" style="fill:var(--color-charcoal)"/>`;
  } else if (pin === "eligible") {
    body = `fill:${purple}`;
    inner = `<circle cx="15" cy="15" r="5" style="fill:var(--color-surface)"/>`;
  } else if (pin === "gray") {
    body = `fill:var(--color-text-disabled)`;
    inner = `<circle cx="15" cy="15" r="5" style="fill:var(--color-surface)"/>`;
  } else if (pin === "unknown") {
    body = `fill:var(--color-surface);stroke:${purple};stroke-width:2`;
    inner = `<text x="15" y="19.5" text-anchor="middle" font-size="12" font-weight="700" style="fill:${purple}" font-family="sans-serif">?</text>`;
  } else {
    body = `fill:var(--color-surface);stroke:${purple};stroke-width:2`;
    inner = `<path transform="translate(8.5 8.2) scale(.55)" d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" style="fill:none;stroke:${purple};stroke-width:2.6"/>`;
  }
  const content =
    `<div role="img" aria-label="${escapeAttr(label)}" style="width:${w}px;height:${h}px;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(0,0,0,.25))">` +
    `<svg width="${w}" height="${h}" viewBox="0 0 30 38" aria-hidden="true">` +
    `<path d="M15 1C7 1 1 7 1 15c0 10 14 22 14 22s14-12 14-22C29 7 23 1 15 1Z" style="${body}"/>${inner}</svg></div>`;
  return { content, size: { width: w, height: h }, anchor: { x: w / 2, y: h } };
}

/** 판정 핀 접근성 이름 */
export function pinLabel(title: string, pin: Exclude<MapPin, "none">): string {
  const status = { eligible: "참여 가능", unknown: "확인 필요", verification: "인증 시 참여 가능", gray: "참여 불가" }[pin];
  return `${title} · ${status}`;
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * 네이버 지도 호출을 안전하게 감싼다.
 * 인증 실패(navermap_authFailure) 뒤에는 지도 내부 상태가 비어 setMap·removeListener 같은 정리 호출도 오류를 던진다.
 * 정리 중 오류가 화면 전체 오류로 번지지 않게 무시하고 경고만 남긴다.
 */
export function safely(fn: () => void): void {
  try {
    fn();
  } catch (error) {
    console.warn("[naver-maps]", error);
  }
}
