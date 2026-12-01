import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { DeadlineItemView } from "@/lib/participant/home/build-home";

/** 신청 마감 임박 (7일 이내, 최대 3건) */
export function DeadlineSoonList({ items }: { items: DeadlineItemView[] }) {
  return (
    <section aria-labelledby="deadline-soon">
      <h2 id="deadline-soon" className="mb-1 text-[15px] font-bold">
        신청 마감 임박
      </h2>
      {items.length === 0 ? (
        <p className="py-3 text-sm text-text-subtle">7일 안에 마감되는 행사가 없어요.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="border-b border-line last:border-0">
              <Link href={item.href} className="flex items-center gap-3 py-3">
                <span className="w-12 flex-none font-display text-[15px] font-bold text-brand-purple">{item.dday}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{item.title}</span>
                  <span className="block text-xs text-text-muted">
                    {[item.deadlineText, item.capacityText].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight aria-hidden size={18} className="flex-none text-text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
