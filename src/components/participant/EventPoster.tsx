import Image from "next/image";
import type { PosterTone, PosterView } from "@/lib/participant/events/types";

const TONE: Record<PosterTone, { box: string; kicker: string; headline: string }> = {
  purple: { box: "bg-brand-purple-deep", kicker: "text-surface", headline: "text-brand-lime" },
  charcoal: { box: "bg-charcoal", kicker: "text-surface", headline: "text-brand-lime" },
  lavender: { box: "bg-lavender", kicker: "text-brand-purple-deep", headline: "text-brand-purple-deep" },
  muted: { box: "bg-surface-muted", kicker: "text-text-muted", headline: "text-text" },
  lime: { box: "bg-brand-lime", kicker: "text-charcoal", headline: "text-charcoal" },
};

const isRemote = (url: string) => /^https?:\/\//.test(url);
const isUnoptimized = (url: string) => url.endsWith(".svg") || url.startsWith("/api/") || isRemote(url);

/** 포스터. 이미지는 원본 비율을 유지(contain)하고 자르거나 늘리지 않는다. */
export function EventPoster({
  poster,
  className = "",
  compact = false,
  sizes = "(min-width: 1024px) 260px, 170px",
}: {
  poster: PosterView;
  className?: string;
  /** 목록 썸네일: 작은 글자, 머리말 생략 */
  compact?: boolean;
  /** 이미지 포스터의 표시 폭 힌트 (next/image sizes) */
  sizes?: string;
}) {
  if (poster.kind === "image") {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-surface-muted ${className}`}>
        <Image
          src={poster.url}
          alt={poster.alt}
          fill
          sizes={sizes}
          // SVG는 이미지 최적화 대상이 아니다(Next 기본값으로 막힘) — 원본 그대로 쓴다.
          // 내부 확인용 포스터(/api/…)와 운영 포스터(Supabase 단기 서명 URL)는 이미지 최적화 캐시를 거치지 않는다
          // (서명 URL은 저장·캐시 금지, 외부 호스트는 next.config 허용 목록 없이 최적화하면 오류).
          unoptimized={isUnoptimized(poster.url)}
          referrerPolicy={isRemote(poster.url) ? "no-referrer" : undefined}
          className="object-contain"
        />
      </div>
    );
  }
  const tone = TONE[poster.tone];
  return (
    <div
      aria-hidden
      className={`flex flex-col justify-between rounded-xl font-display font-bold ${compact ? "justify-end rounded-md p-1.5" : "p-3"} ${tone.box} ${className}`}
    >
      {!compact && <span className={`text-[10px] tracking-[0.1em] ${tone.kicker}`}>{poster.kicker}</span>}
      <span
        className={`leading-[0.95] whitespace-pre-line ${compact ? "text-[10px]" : "text-[26px] lg:text-[30px]"} ${tone.headline}`}
      >
        {poster.headline}
      </span>
    </div>
  );
}
