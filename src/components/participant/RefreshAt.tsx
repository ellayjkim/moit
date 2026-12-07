"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** 홍보 우대 만료(active_until) 시각에 목록을 다시 조회한다 (F1 5-1 만료 갱신). */
export function RefreshAt({ at }: { at: string | null }) {
  const router = useRouter();
  useEffect(() => {
    if (!at) return;
    const delay = Date.parse(at) - Date.now();
    // setTimeout 최대치(약 24.8일)를 넘으면 예약하지 않는다. 그 전에 다시 방문하면 새로 계산된다.
    if (Number.isNaN(delay) || delay > 2_147_000_000) return;
    const timer = setTimeout(() => router.refresh(), Math.max(0, delay) + 1000);
    return () => clearTimeout(timer);
  }, [at, router]);
  return null;
}
