"use client";

import { ChevronDown } from "lucide-react";
import type { MapItemView } from "@/lib/participant/map/build-map";
import { ApplicationStateLabel, DemoBadge, EligibilityBadge, PromotionBadge } from "../badges";
import { EventPoster } from "../EventPoster";

/** 지도 범위 안 행사 목록 (전체 → 선택 조건 확인 필요 → 참여할 수 없는 행사) */
type DistanceOf = ((item: MapItemView) => string) | undefined;

export function MapEventList({
  items,
  selectedId,
  onSelect,
  distanceOf,
}: {
  items: MapItemView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** 현재 위치를 받았을 때만: 행사까지 거리 */
  distanceOf?: DistanceOf;
}) {
  const main = items.filter((i) => i.group === "main");
  const checkNeeded = items.filter((i) => i.group === "check_needed");
  const verification = items.filter((i) => i.group === "verification");
  const directUnknown = items.filter((i) => i.group === "direct_unknown");
  const ineligible = items.filter((i) => i.group === "ineligible");

  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-text-subtle">
        이 지역에 조건에 맞는 행사가 없어요.
        <br />
        지도를 옮기거나 조건을 바꿔 보세요.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul>
        {main.map((item) => (
          <li key={item.id}>
            <MapListRow item={item} selected={item.id === selectedId} onSelect={onSelect} distance={distanceOf?.(item)} />
          </li>
        ))}
      </ul>
      <Group title="확인 필요" items={checkNeeded} selectedId={selectedId} onSelect={onSelect} distanceOf={distanceOf} />
      <Group title="인증 시 참여 가능" items={verification} selectedId={selectedId} onSelect={onSelect} distanceOf={distanceOf} />
      <Group title="선택 조건 확인 필요" items={directUnknown} selectedId={selectedId} onSelect={onSelect} distanceOf={distanceOf} />
      <Group title="참여할 수 없는 행사" items={ineligible} selectedId={selectedId} onSelect={onSelect} distanceOf={distanceOf} />
    </div>
  );
}

function Group({
  title,
  items,
  selectedId,
  onSelect,
  distanceOf,
}: {
  title: string;
  items: MapItemView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  distanceOf?: DistanceOf;
}) {
  if (items.length === 0) return null;
  return (
    <details className="group rounded-button bg-surface-muted">
      <summary className="flex h-11 cursor-pointer list-none items-center justify-between px-3 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
        <span>
          {title} <span className="font-display text-brand-purple">{items.length}</span>개 보기
        </span>
        <ChevronDown aria-hidden size={16} className="text-text-subtle transition-transform group-open:rotate-180" />
      </summary>
      <ul className="bg-surface px-1">
        {items.map((item) => (
          <li key={item.id}>
            <MapListRow item={item} selected={item.id === selectedId} onSelect={onSelect} showReason distance={distanceOf?.(item)} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function MapListRow({
  item,
  selected,
  onSelect,
  showReason = false,
  distance,
}: {
  item: MapItemView;
  selected: boolean;
  onSelect: (id: string) => void;
  showReason?: boolean;
  distance?: string;
}) {
  const { card } = item;
  const meta = [distance && `${distance} 거리`, card.schedule, card.place, card.fee].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-button border-b border-line px-2 py-3 text-left last:border-0 ${
        selected ? "bg-lavender" : "hover:bg-surface-muted"
      }`}
    >
      <EventPoster poster={card.poster} compact sizes="56px" className="relative h-[70px] w-14 flex-none" />
      <span className="min-w-0 flex-1">
        <span className="mb-1 flex flex-wrap gap-1">
          {card.promoted && <PromotionBadge />}
          <EligibilityBadge result={card.result} />
          {card.applicationLabel && <ApplicationStateLabel label={card.applicationLabel} />}
          {card.isDemo && <DemoBadge label={card.dataLabel} />}
        </span>
        <span className="block truncate text-sm font-bold">{card.title}</span>
        <span className="block truncate text-xs text-text-muted">
          {showReason && card.reasonText ? card.reasonText : meta}
        </span>
      </span>
    </button>
  );
}
