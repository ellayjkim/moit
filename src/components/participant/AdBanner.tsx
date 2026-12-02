import { ExternalLink } from "lucide-react";
import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { BrandAd } from "@/lib/participant/events/types";
import { AdBadge, DemoBadge } from "./badges";

/** 브랜드 광고 배너. 행사(홍보)와 별개이며 '광고' 라벨을 단다. */
export function AdBanner({ ad }: { ad: BrandAd }) {
  const content = (
    <>
      <AdBadge />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[9px] font-bold tracking-[0.1em] text-text-subtle lg:text-[11px]">{ad.kicker}</p>
        <p className="truncate text-[15px] font-bold lg:text-lg">{ad.title}</p>
        <p className="truncate text-xs text-text-muted">{ad.body}</p>
      </div>
      {ad.is_demo && !isPresentationMode() && <DemoBadge />}
      {ad.link_url && <ExternalLink aria-hidden size={18} className="flex-none text-text-muted" />}
    </>
  );
  const className =
    "flex h-20 items-center gap-3 rounded-[14px] bg-surface-muted px-4 lg:h-[92px] lg:gap-4 lg:rounded-card lg:px-6";

  if (!ad.link_url) {
    return (
      <aside aria-label="광고" className={className}>
        {content}
      </aside>
    );
  }
  return (
    <a href={ad.link_url} target="_blank" rel="noopener noreferrer sponsored" aria-label={`광고: ${ad.title}`} className={className}>
      {content}
    </a>
  );
}
