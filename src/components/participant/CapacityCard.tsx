import { Users } from "lucide-react";
import type { CapacityView } from "@/lib/participant/events/build-detail";

/** 참가 신청 현황 (UI_GUIDE 5.2). 신청 수는 참석 수가 아니다. 모르는 현재·잔여 숫자는 만들지 않는다. */
export function CapacityCard({ capacity }: { capacity: CapacityView }) {
  if (capacity.kind === "unlimited") {
    return (
      <div className="flex items-center gap-2 rounded-button bg-surface-muted p-3.5 text-sm font-semibold">
        <Users aria-hidden size={18} className="text-text-muted" />
        참가 인원 제한 없음
      </div>
    );
  }
  if (capacity.kind === "total") {
    return (
      <div className="flex items-center gap-2 rounded-button bg-surface-muted p-3.5 text-sm font-semibold">
        <Users aria-hidden size={18} className="text-text-muted" />
        정원 {capacity.limit}명
      </div>
    );
  }
  return (
    <div className="rounded-button bg-surface-muted p-3.5">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-bold">참가 신청 현황</span>
        <span className="font-display text-sm font-bold">
          <span className="text-brand-purple">{capacity.current}</span> / {capacity.limit}명
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="신청 인원"
        aria-valuemin={0}
        aria-valuemax={capacity.limit}
        aria-valuenow={capacity.current}
        className="h-2 overflow-hidden rounded-chip bg-surface"
      >
        <span className="block h-full rounded-chip bg-brand-purple" style={{ width: `${capacity.percent}%` }} />
      </div>
      <p className={`mt-2 text-xs ${capacity.full ? "font-semibold text-text" : "text-text-muted"}`}>
        {capacity.remainingText} · 신청 인원이며 참석 인원이 아니에요
      </p>
    </div>
  );
}
