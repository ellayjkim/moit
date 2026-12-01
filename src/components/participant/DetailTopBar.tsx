"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Share2 } from "lucide-react";

/** 집중 화면 상단 바 (모바일). 뒤로 가기는 이전 화면이 없으면 fallbackHref로 이동한다. */
export function DetailTopBar({
  title,
  fallbackHref = "/home",
  share,
}: {
  title: string;
  fallbackHref?: string;
  /** 공유할 제목. 없으면 공유 버튼을 숨긴다. */
  share?: string;
}) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="relative flex h-14 items-center justify-center px-2">
        <button
          type="button"
          aria-label="뒤로 가기"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
          className="absolute left-1 flex h-11 w-11 items-center justify-center rounded-chip hover:bg-surface-muted"
        >
          <ChevronLeft aria-hidden size={24} />
        </button>
        <p className="text-base font-bold">{title}</p>
        {share && (
          <span className="absolute right-1">
            <ShareButton title={share} />
          </span>
        )}
      </div>
    </header>
  );
}

/** 링크 공유: 지원하면 시스템 공유, 아니면 링크 복사 */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function onShare() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 사용자가 공유를 취소한 경우 등은 무시한다.
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="링크 공유"
        onClick={onShare}
        className="flex h-11 w-11 items-center justify-center rounded-chip hover:bg-surface-muted"
      >
        <Share2 aria-hidden size={20} />
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "링크를 복사했어요" : ""}
      </span>
      {copied && (
        <span className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-chip bg-charcoal px-4 py-2 text-sm text-surface">
          링크를 복사했어요
        </span>
      )}
    </>
  );
}
