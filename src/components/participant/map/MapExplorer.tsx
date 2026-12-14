"use client";

import Script from "next/script";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, LocateFixed, MapPinOff } from "lucide-react";
import type { LatLngLiteral, MapItemView } from "@/lib/participant/map/build-map";
import {
  getNaverMaps,
  naverMapsScriptUrl,
  pinIcon,
  pinLabel,
  safely,
  type NaverMap,
  type NaverMarker,
} from "@/lib/participant/map/naver";
import { formatDistance, distanceMeters, sortItems, type ListSort } from "@/lib/participant/map/nearby";
import { selectionOffset } from "@/lib/participant/map/selection-offset";
import { MapEventList } from "./MapEventList";
import { MapDetailPanel, MapPreviewCard } from "./MapEventPanels";

type MapStatus = "loading" | "ready" | "no-key" | "auth-failed" | "load-failed";

/**
 * 지도 탐색 (시안 01·03·11).
 * - 모바일: 지도 + 하단 목록(접힘/펼침 2단계). 핀을 누르면 미리보기 카드.
 * - PC(≥1024px): 왼쪽 목록 + 지도 + 오른쪽 상세 패널(1280px 이상 고정, 그 아래는 지도 위 오버레이).
 * - 목록은 지도에 보이는 범위의 행사만 보여 준다(F1 4장: 지도는 뷰포트 좌표 기준).
 * - 현재 위치는 버튼을 눌러 동의했을 때만 쓰고 저장하지 않는다.
 */
export function MapExplorer({
  items,
  center,
  zoom,
  keyId,
  withoutCoordinates,
  filterChips,
  loggedIn,
}: {
  items: MapItemView[];
  center: LatLngLiteral;
  zoom: number;
  keyId: string | null;
  withoutCoordinates: number;
  /** 맞춤 필터 ON일 때 적용 조건 칩 (OFF면 null) */
  filterChips: string[] | null;
  loggedIn: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<NaverMap | null>(null);
  const markersRef = useRef(new Map<string, NaverMarker>());
  const meMarkerRef = useRef<NaverMarker | null>(null);

  const [status, setStatus] = useState<MapStatus>(keyId ? "loading" : "no-key");
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [locateMessage, setLocateMessage] = useState<string | null>(null);
  // 현재 위치: 화면에서 거리 계산에만 쓴다 (서버로 보내거나 저장하지 않는다)
  const [here, setHere] = useState<LatLngLiteral | null>(null);
  const [sort, setSort] = useState<ListSort>("recommended");

  // 조건이 바뀌어 목록에서 빠진 행사는 선택을 푼다.
  const selected = items.find((i) => i.id === selectedId) ?? null;
  const visibleItems = useMemo(
    () => sortItems(visibleIds ? items.filter((i) => visibleIds.has(i.id)) : items, sort, here),
    [items, visibleIds, sort, here],
  );

  useEffect(() => {
    window.navermap_authFailure = () => {
      setStatus("auth-failed");
      setVisibleIds(null); // 지도 범위를 알 수 없으니 목록은 전체를 보여 준다
      setSelectedId(null);
    };
    return () => {
      window.navermap_authFailure = undefined;
    };
  }, []);

  const updateVisible = useCallback(() => {
    const maps = getNaverMaps();
    const map = mapRef.current;
    if (!maps || !map) return;
    safely(() => {
      const bounds = map.getBounds();
      setVisibleIds(new Set(items.filter((i) => bounds.hasLatLng(new maps.LatLng(i.lat, i.lng))).map((i) => i.id)));
    });
  }, [items]);

  // 지도 생성 (스크립트 준비 후 한 번)
  const initMap = useCallback(() => {
    const maps = getNaverMaps();
    if (!maps || !containerRef.current || mapRef.current) return;
    mapRef.current = new maps.Map(containerRef.current, {
      center: new maps.LatLng(center.lat, center.lng),
      zoom,
      zoomControl: false,
      scaleControl: false,
    });
    maps.Event.addListener(mapRef.current, "click", () => setSelectedId(null));
    setStatus((s) => (s === "auth-failed" ? s : "ready"));
  }, [center.lat, center.lng, zoom]);

  // 이미 스크립트가 로드된 상태로 다시 들어온 경우
  useEffect(() => {
    if (keyId && getNaverMaps()) initMap();
  }, [keyId, initMap]);

  useEffect(() => {
    const markers = markersRef.current;
    return () => {
      markers.forEach((m) => safely(() => m.setMap(null)));
      markers.clear();
      safely(() => meMarkerRef.current?.setMap(null));
      safely(() => mapRef.current?.destroy?.());
      mapRef.current = null;
    };
  }, []);

  // 지역 선택 등으로 중심이 바뀌면 이동
  useEffect(() => {
    const maps = getNaverMaps();
    if (!maps || !mapRef.current) return;
    const map = mapRef.current;
    safely(() => {
      map.setCenter(new maps.LatLng(center.lat, center.lng));
      map.setZoom(zoom);
    });
  }, [center.lat, center.lng, zoom, status]);

  // 마커 다시 그리기 (조건이 바뀌면 items가 바뀐다)
  useEffect(() => {
    const maps = getNaverMaps();
    const map = mapRef.current;
    if (status !== "ready" || !maps || !map) return;
    const markers = markersRef.current;
    markers.forEach((m) => safely(() => m.setMap(null)));
    markers.clear();

    for (const item of items) {
      if (item.pin === "none") continue; // 선택 조건 확인 필요: 핀 없음
      const marker = new maps.Marker({
        map,
        position: new maps.LatLng(item.lat, item.lng),
        icon: pinIcon(item.pin, false, pinLabel(item.card.title, item.pin)),
        title: item.card.title,
        zIndex: item.pin === "gray" ? 10 : 20,
      });
      maps.Event.addListener(marker, "click", () => setSelectedId(item.id));
      markers.set(item.id, marker);
    }
    const idle = maps.Event.addListener(map, "idle", updateVisible);
    updateVisible();
    return () => safely(() => maps.Event.removeListener(idle));
  }, [items, status, updateVisible]);

  // 선택 핀 강조 + 이동
  useEffect(() => {
    const maps = getNaverMaps();
    markersRef.current.forEach((marker, id) => {
      const item = items.find((i) => i.id === id);
      if (!item || item.pin === "none") return;
      const pin = item.pin;
      const isSelected = id === selectedId;
      safely(() => {
        marker.setIcon(pinIcon(pin, isSelected, pinLabel(item.card.title, pin)));
        marker.setZIndex(isSelected ? 100 : pin === "gray" ? 10 : 20);
      });
    });
    const map = mapRef.current;
    if (!maps || !map || !selected || status !== "ready") return;
    safely(() => map.panTo(new maps.LatLng(selected.lat, selected.lng)));
    // 미리보기 카드(모바일)·오버레이 패널(1024~1279px)에 핀이 가려지지 않게 한 번 더 옮긴다.
    const card = document.querySelector<HTMLElement>("[data-map-preview]");
    const offset = selectionOffset(window.innerWidth, card?.offsetHeight ?? 0);
    if (!offset) return;
    const listener = maps.Event.addListener(map, "idle", () => {
      safely(() => maps.Event.removeListener(listener));
      safely(() => map.panBy(offset));
    });
    return () => safely(() => maps.Event.removeListener(listener));
  }, [selectedId, selected, items, status]);

  function locate() {
    const maps = getNaverMaps();
    if (!navigator.geolocation) {
      setLocateMessage("이 브라우저에서는 현재 위치를 쓸 수 없어요.");
      return;
    }
    setLocateMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSort("nearest");
        if (!maps || !mapRef.current) return;
        const here = new maps.LatLng(pos.coords.latitude, pos.coords.longitude);
        mapRef.current.panTo(here);
        safely(() => meMarkerRef.current?.setMap(null));
        meMarkerRef.current = new maps.Marker({
          map: mapRef.current,
          position: here,
          zIndex: 5,
          icon: {
            content:
              '<div role="img" aria-label="현재 위치" style="width:18px;height:18px;border-radius:50%;background:var(--color-brand-purple);border:3px solid var(--color-surface);box-shadow:0 0 0 4px var(--color-lavender)"></div>',
            size: { width: 18, height: 18 },
            anchor: { x: 9, y: 9 },
          },
        });
      },
      () => setLocateMessage("위치 권한이 없어 현재 위치를 표시할 수 없어요."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  const select = (id: string) => {
    setSelectedId(id);
    setSheetOpen(false);
  };
  const countLabel = (
    <span className="text-[15px] font-bold">
      이 지역 행사 <span className="font-display text-brand-purple">{visibleItems.length}</span>
    </span>
  );
  const filterNote = filterChips ? (
    <div className="mb-2 rounded-button bg-lavender px-3 py-2">
      <p className="text-xs font-bold text-brand-purple-deep">개인 맞춤 필터 켜짐 · 내 참여 자격 + 저장한 조건</p>
      {filterChips.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {filterChips.map((c) => (
            <span key={c} className="inline-flex h-6 items-center rounded-chip bg-surface px-2 text-[11px] font-semibold text-brand-purple-deep">
              {c}
            </span>
          ))}
        </div>
      )}
    </div>
  ) : null;
  const distanceOf = here ? (item: MapItemView) => formatDistance(distanceMeters(here, item)) : undefined;
  const sortBar = here ? (
    <div className="mb-2 flex items-center gap-1.5 px-1">
      <div role="radiogroup" aria-label="목록 정렬" className="flex gap-1">
        {(
          [
            ["nearest", "가까운 순"],
            ["recommended", "추천순"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={sort === value}
            onClick={() => setSort(value)}
            className={`inline-flex h-8 items-center rounded-chip px-3 text-xs font-semibold ${
              sort === value ? "border border-charcoal bg-brand-lime text-charcoal" : "border border-line text-text-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="min-w-0 flex-1 truncate text-right text-[11px] text-text-subtle">위치는 거리 계산에만 쓰고 저장 안 해요</span>
    </div>
  ) : null;
  const coordinateNote =
    withoutCoordinates > 0 ? (
      <p className="mt-2 text-xs text-text-subtle">위치 정보가 없는 행사 {withoutCoordinates}개는 지도에 표시되지 않아요.</p>
    ) : null;

  return (
    <div className="relative flex h-full min-h-0">
      {keyId && (
        <Script
          src={naverMapsScriptUrl(keyId)}
          strategy="afterInteractive"
          onReady={initMap}
          onError={() => setStatus("load-failed")}
        />
      )}

      {/* PC 왼쪽 목록 */}
      <aside className="hidden w-[380px] flex-none flex-col border-r border-line lg:flex">
        <div className="flex-none px-5 pt-4 pb-2">{countLabel}</div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {sortBar}
          {filterNote}
          <MapEventList items={visibleItems} selectedId={selectedId} onSelect={setSelectedId} distanceOf={distanceOf} />
          <div className="px-2">{coordinateNote}</div>
        </div>
      </aside>

      {/* 지도 */}
      <div className="relative min-w-0 flex-1">
        {/* 네이버 지도가 컨테이너 스타일(position 등)을 바꾸므로 위치는 바깥 틀이 잡는다 */}
        <div className="absolute inset-0">
          <div ref={containerRef} className="h-full w-full bg-surface-muted" aria-label="행사 지도" role="application" />
        </div>
        {status !== "ready" && <MapFallback status={status} />}

        <button
          type="button"
          onClick={locate}
          aria-label="현재 위치로 이동"
          disabled={status !== "ready"}
          className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-button bg-surface shadow-md disabled:text-text-disabled"
        >
          <LocateFixed aria-hidden size={20} />
        </button>
        {locateMessage && (
          <p role="status" className="absolute top-16 right-3 z-10 max-w-[240px] rounded-button bg-charcoal px-3 py-2 text-xs text-surface">
            {locateMessage}
          </p>
        )}

        {/* 모바일: 미리보기 또는 하단 목록 */}
        <div className="lg:hidden">
          {selected ? (
            <MapPreviewCard item={selected} loggedIn={loggedIn} onClose={() => setSelectedId(null)} />
          ) : (
            <section
              aria-label="이 지역 행사 목록"
              className={`absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-sheet bg-surface shadow-[0_-4px_16px_rgb(0_0_0/0.06)] transition-[height] ${
                sheetOpen ? "h-[calc(100%-1.5rem)]" : "h-[42%]"
              }`}
            >
              <button
                type="button"
                onClick={() => setSheetOpen((v) => !v)}
                aria-expanded={sheetOpen}
                className="flex flex-none flex-col items-center gap-2 px-4 pt-2 pb-1"
              >
                <span aria-hidden className="h-1 w-9 rounded-chip bg-line" />
                <span className="flex w-full items-center justify-between">
                  {countLabel}
                  <span className="flex items-center gap-0.5 text-xs text-text-muted">
                    {sheetOpen ? "지도 보기" : "목록 펼치기"}
                    <ChevronUp aria-hidden size={16} className={sheetOpen ? "rotate-180" : ""} />
                  </span>
                </span>
              </button>
              <div className="flex-1 overflow-y-auto px-2 pb-3">
                {sortBar}
                {filterNote}
                <MapEventList items={visibleItems} selectedId={selectedId} onSelect={select} distanceOf={distanceOf} />
                <div className="px-2">{coordinateNote}</div>
              </div>
            </section>
          )}
        </div>

        {/* 1024~1279px: 지도 위 오른쪽 오버레이 */}
        {selected && (
          <div className="absolute inset-y-0 right-0 z-20 hidden w-[400px] border-l border-line shadow-xl lg:block xl:hidden">
            <MapDetailPanel item={selected} loggedIn={loggedIn} onClose={() => setSelectedId(null)} />
          </div>
        )}
      </div>

      {/* 1280px 이상: 오른쪽 상세 패널 고정 */}
      {selected && (
        <div className="hidden w-[400px] flex-none border-l border-line xl:block">
          <MapDetailPanel item={selected} loggedIn={loggedIn} onClose={() => setSelectedId(null)} />
        </div>
      )}
    </div>
  );
}

function MapFallback({ status }: { status: MapStatus }) {
  const message =
    status === "loading"
      ? "지도를 불러오는 중이에요"
      : status === "no-key"
        ? "지도 키가 설정되지 않았어요 (NEXT_PUBLIC_NAVER_MAP_CLIENT_ID)"
        : status === "auth-failed"
          ? "지도 인증에 실패했어요. 네이버 클라우드 콘솔의 서비스 URL 등록을 확인해 주세요."
          : "지도를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-start gap-2 bg-surface-muted px-6 pt-[18%] text-center">
      {status !== "loading" && (
        <span className="flex h-11 w-11 items-center justify-center rounded-button bg-lavender text-brand-purple">
          <MapPinOff aria-hidden size={22} />
        </span>
      )}
      <p className={`text-sm ${status === "loading" ? "animate-pulse text-text-subtle" : "font-semibold"}`}>{message}</p>
      {status !== "loading" && <p className="text-xs text-text-subtle">목록에서 행사를 계속 볼 수 있어요.</p>}
    </div>
  );
}
