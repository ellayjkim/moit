import Link from "next/link";
import type { EventCardView } from "@/lib/participant/home/build-home";
import { ApplicationStateLabel, DemoBadge, EligibilityBadge, PromotionBadge } from "./badges";
import { EventPoster } from "./EventPoster";

/** 홈 매거진 포스터 카드 */
export function EventPosterCard({ event }: { event: EventCardView }) {
  const meta = [event.schedule, event.place, event.fee].filter(Boolean).join(" · ");
  return (
    <Link href={event.href} className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-brand-purple">
      <div className="relative">
        <EventPoster poster={event.poster} className="h-[200px] lg:h-[300px]" />
        {event.isDemo && (
          <span className="absolute top-2 right-2">
            <DemoBadge label={event.dataLabel} />
          </span>
        )}
      </div>
      <div className="mt-2 mb-1 flex flex-wrap gap-1">
        {event.promoted && <PromotionBadge />}
        <EligibilityBadge result={event.result} />
        {event.applicationLabel && <ApplicationStateLabel label={event.applicationLabel} />}
      </div>
      <p className="line-clamp-2 text-sm font-bold group-hover:underline lg:text-base">{event.title}</p>
      <p className="mt-0.5 text-xs text-text-muted lg:text-[13px]">{meta}</p>
    </Link>
  );
}

/** 접힌 묶음 안의 한 줄 카드 (이유 문구 표시) */
export function EventReasonRow({ event }: { event: EventCardView }) {
  return (
    <Link
      href={event.href}
      className="flex items-center gap-3 border-b border-line py-3 last:border-0 focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <EventPoster poster={event.poster} compact className="h-16 w-12 flex-none" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1">
          <EligibilityBadge result={event.result} />
          {event.isDemo && <DemoBadge label={event.dataLabel} />}
        </div>
        <p className="truncate text-sm font-semibold">{event.title}</p>
        {event.reasonText && <p className="text-xs text-text-muted">{event.reasonText}</p>}
      </div>
    </Link>
  );
}
