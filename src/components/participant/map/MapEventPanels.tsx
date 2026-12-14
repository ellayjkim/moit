"use client";

import Link from "next/link";
import { ShieldCheck, X } from "lucide-react";
import type { MapItemView } from "@/lib/participant/map/build-map";
import { ApplyButton } from "../ApplyButton";
import { ApplicationStateLabel, DemoBadge, EligibilityBadge, PromotionBadge } from "../badges";
import { CapacityCard } from "../CapacityCard";
import { EventPoster } from "../EventPoster";
import { FavoriteButton } from "../FavoriteButton";

function Badges({ item }: { item: MapItemView }) {
  const { card, detail } = item;
  return (
    <div className="flex flex-wrap gap-1">
      {card.promoted && <PromotionBadge />}
      <EligibilityBadge result={card.result} />
      {detail.onsiteIdCheck && (
        <span className="inline-flex h-6 items-center gap-1 rounded-md bg-lavender px-2 text-xs font-semibold text-brand-purple-deep">
          <ShieldCheck aria-hidden size={12} />
          현장 신분증 확인
        </span>
      )}
      {card.applicationLabel && <ApplicationStateLabel label={card.applicationLabel} />}
    </div>
  );
}

/** 모바일 핀 미리보기 (시안 03) */
export function MapPreviewCard({ item, loggedIn, onClose }: { item: MapItemView; loggedIn: boolean; onClose: () => void }) {
  const { card, detail } = item;
  const venue = detail.rows.find((r) => r.label === "장소")?.value;
  return (
    <section
      data-map-preview
      aria-label={`${card.title} 미리보기`}
      className="absolute inset-x-3 bottom-3 z-20 rounded-sheet bg-surface p-4 shadow-[0_8px_28px_rgb(25_25_25/0.16)]"
    >
      <button
        type="button"
        aria-label="미리보기 닫기"
        onClick={onClose}
        className="absolute top-2 right-2 flex h-10 w-10 items-center justify-center rounded-chip text-text-subtle hover:bg-surface-muted"
      >
        <X aria-hidden size={18} />
      </button>
      <div className="flex gap-3 pr-8">
        <div className="relative flex-none">
          <EventPoster poster={card.poster} compact sizes="72px" className="relative h-[92px] w-[72px]" />
          {card.isDemo && (
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 scale-90">
              <DemoBadge label={card.dataLabel} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Badges item={item} />
          <p className="mt-1.5 line-clamp-2 text-base font-bold">{card.title}</p>
          <p className="mt-0.5 text-xs text-text-muted">
            {[card.categoryLabel, venue].filter(Boolean).join(" · ")}
            <br />
            {[card.schedule, card.fee].join(" · ")}
          </p>
        </div>
      </div>
      {detail.capacity && (
        <div className="mt-3">
          <CapacityCard capacity={detail.capacity} />
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <FavoriteButton eventId={item.id} saved={item.saved} loggedIn={loggedIn} />
        <Link
          href={card.href}
          className="flex h-[52px] flex-1 items-center justify-center rounded-button border border-line text-[15px] font-bold"
        >
          상세 보기
        </Link>
        <div className="flex-[1.4]">
          <ApplyButton action={detail.action} />
        </div>
      </div>
    </section>
  );
}

/** PC 오른쪽 상세 패널 (시안 11) */
export function MapDetailPanel({ item, loggedIn, onClose }: { item: MapItemView; loggedIn: boolean; onClose: () => void }) {
  const { card, detail } = item;
  return (
    <section aria-label={`${card.title} 상세`} className="flex h-full flex-col bg-surface">
      <div className="flex h-13 flex-none items-center justify-between border-b border-line px-4 py-2">
        <span className="text-sm font-bold">행사 상세</span>
        <button
          type="button"
          aria-label="상세 패널 닫기"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-chip text-text-muted hover:bg-surface-muted"
        >
          <X aria-hidden size={18} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex gap-3.5">
          <div className="relative flex-none">
            <EventPoster poster={card.poster} compact sizes="110px" className="relative h-[140px] w-[110px]" />
          </div>
          <div className="min-w-0">
            <Badges item={item} />
            <h2 className="mt-2 text-lg leading-snug font-bold">{card.title}</h2>
            {detail.organizer && <p className="text-xs text-text-muted">주최 · {detail.organizer}</p>}
            {card.isDemo && (
              <span className="mt-1.5 inline-block">
                <DemoBadge label={card.dataLabel} />
              </span>
            )}
          </div>
        </div>

        {detail.reasons.length > 0 && (
          <ul className="mt-3 list-disc space-y-0.5 rounded-button bg-status-unknown-bg p-3 pl-7 text-xs text-status-unknown-fg">
            {detail.reasons.map((r) => (
              <li key={r.text}>{r.text}</li>
            ))}
          </ul>
        )}

        <dl className="mt-2">
          {detail.rows.map((r) => (
            <div key={r.label} className="flex gap-3 border-b border-line py-2.5 text-[13px] last:border-0">
              <dt className="w-14 flex-none text-text-subtle">{r.label}</dt>
              <dd className="min-w-0 flex-1">
                {r.value}
                {r.badge && <span className="ml-1 text-[11px] font-bold text-deadline">{r.badge}</span>}
              </dd>
            </div>
          ))}
        </dl>

        {detail.capacity && (
          <div className="mt-2">
            <CapacityCard capacity={detail.capacity} />
          </div>
        )}
        <Link href={card.href} className="mt-3 inline-block text-sm font-semibold text-brand-purple underline">
          상세 페이지 열기
        </Link>
      </div>
      <div className="flex flex-none gap-2 border-t border-line p-3">
        <FavoriteButton eventId={item.id} saved={item.saved} loggedIn={loggedIn} />
        <div className="flex-1">
          <ApplyButton action={detail.action} />
        </div>
      </div>
    </section>
  );
}
