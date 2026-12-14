"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

// 개인 사용자 화면 공통 오류 화면 (UI_GUIDE 4장 '오류 B': 브랜드 포인트 + 구체적인 조치).
// Next 16 error.js: props는 error, retry.
export default function ParticipantError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-button bg-lavender text-brand-purple">
        <TriangleAlert aria-hidden size={24} />
      </span>
      <h1 className="text-lg font-bold">화면을 불러오지 못했어요</h1>
      <p className="max-w-sm text-sm text-text-muted">
        잠시 연결이 불안정했을 수 있어요. 다시 시도해도 안 되면 홈에서 다시 들어와 주세요.
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 items-center gap-1.5 rounded-button bg-brand-purple px-5 text-sm font-semibold text-surface"
        >
          <RefreshCw aria-hidden size={16} />
          다시 시도
        </button>
        <Link href="/home" className="inline-flex h-11 items-center rounded-button border border-line px-5 text-sm font-semibold">
          홈으로
        </Link>
      </div>
    </main>
  );
}
