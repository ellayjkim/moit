import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, Heart } from "lucide-react";
import { ApplicationStateLabel, DemoBadge, EligibilityBadge } from "@/components/participant/badges";
import { EventPoster } from "@/components/participant/EventPoster";
import { FavoriteButton } from "@/components/participant/FavoriteButton";
import type { SavedItemView } from "@/lib/participant/favorites/build-saved";
import { loadSaved } from "@/lib/participant/me/load-me";

export const metadata: Metadata = {
  title: "저장한 행사 · MOIT 모잇",
};

export default function SavedPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Link href="/me" className="mb-2 inline-flex h-9 items-center gap-0.5 text-sm text-text-muted">
        <ChevronLeft aria-hidden size={18} />
        마이
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">저장한 행사</h1>
      <Suspense fallback={<div className="mt-3 h-64 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <SavedContent />
      </Suspense>
    </div>
  );
}

async function SavedContent() {
  const { loggedIn, items } = await loadSaved();
  if (!loggedIn) {
    return <p className="mt-4 rounded-card bg-lavender p-6 text-center text-sm">로그인하면 저장한 행사를 볼 수 있어요.</p>;
  }
  if (items.length === 0) {
    return (
      <div className="mt-4 flex flex-col items-center gap-2 rounded-card border border-line px-6 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-button bg-lavender text-brand-purple">
          <Heart aria-hidden size={22} />
        </span>
        <p className="text-sm font-semibold">아직 저장한 행사가 없어요</p>
        <p className="text-xs text-text-subtle">행사 상세나 지도 미리보기의 하트를 눌러 저장해 보세요.</p>
      </div>
    );
  }
  return (
    <>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <SavedRow item={item} />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-text-subtle">
        저장한 행사는 캘린더에도 표시돼요.{isPresentationMode() ? null : " 시연용 저장은 이 브라우저에만 남아요."}
      </p>
    </>
  );
}

function SavedRow({ item }: { item: SavedItemView }) {
  const body = (
    <>
      <EventPoster poster={item.poster} compact sizes="48px" className="relative h-16 w-12 flex-none" />
      <span className="min-w-0 flex-1">
        <span className="mb-1 flex flex-wrap gap-1">
          {item.status === "active" ? (
            <>
              <EligibilityBadge result={item.result} />
              {item.applicationLabel && <ApplicationStateLabel label={item.applicationLabel} />}
            </>
          ) : (
            <ApplicationStateLabel label={item.status === "canceled" ? "행사 취소됨" : "지난 행사"} />
          )}
          {item.isDemo && <DemoBadge label={item.dataLabel} />}
        </span>
        <span className={`block truncate text-sm font-bold ${item.status === "active" ? "" : "text-text-muted"}`}>{item.title}</span>
        <span className="block truncate text-xs text-text-muted">{item.meta}</span>
      </span>
    </>
  );
  return (
    <div className={`flex items-center gap-2 rounded-card p-3 ${item.status === "active" ? "border border-line" : "bg-surface-muted"}`}>
      {item.href ? (
        <Link href={item.href} className="flex min-w-0 flex-1 items-center gap-3">
          {body}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      <FavoriteButton eventId={item.id} saved loggedIn size="sm" />
    </div>
  );
}
