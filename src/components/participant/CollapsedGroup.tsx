import { ChevronDown } from "lucide-react";
import type { EventCardView } from "@/lib/participant/home/build-home";
import { EventReasonRow } from "./EventPosterCard";

/** 접힌 묶음 (선택 조건 확인 필요 / 참여할 수 없는 행사) */
export function CollapsedGroup({ title, events }: { title: string; events: EventCardView[] }) {
  if (events.length === 0) return null;
  return (
    <details className="group rounded-button border border-line">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span>
          {title} <span className="font-display text-brand-purple">{events.length}</span>개 보기
        </span>
        <ChevronDown aria-hidden size={18} className="text-text-subtle transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-4">
        {events.map((e) => (
          <EventReasonRow key={e.id} event={e} />
        ))}
      </div>
    </details>
  );
}
