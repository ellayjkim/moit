import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, Search } from "lucide-react";
import { DemoPersonaMenu, DemoPersonaMenuFallback } from "./DemoPersonaMenu";
import { DesktopTabNav, DesktopTabNavView } from "./TabNav";

/** 모바일: 워드마크 헤더(약 56px, 알림 아이콘 없음). PC: 워드마크 + 가로 메뉴 + 검색 + 모드 전환 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-screen-xl items-center gap-3 px-4 lg:h-16 lg:gap-6 lg:px-6">
        <Link href="/home" aria-label="MOIT 홈" className="flex-none">
          <Image
            src="/brand/moit-wordmark.svg"
            alt="MOIT"
            width={1223}
            height={500}
            priority
            unoptimized
            className="h-7 w-auto lg:h-8"
          />
        </Link>
        <Suspense fallback={<DesktopTabNavView pathname={null} />}>
          <DesktopTabNav />
        </Suspense>
        <div className="flex-1" />
        <form action="/home" role="search" className="hidden lg:block">
          <label className="flex h-10 w-72 items-center gap-2 rounded-chip bg-surface-muted px-4 text-text-subtle">
            <Search aria-hidden size={16} />
            <span className="sr-only">행사 검색</span>
            <input
              name="q"
              type="search"
              placeholder="행사명, 주최, 장소 검색"
              className="w-full bg-transparent text-sm text-text outline-none placeholder:text-text-subtle"
            />
          </label>
        </form>
        <Suspense fallback={<DemoPersonaMenuFallback />}>
          <DemoPersonaMenu />
        </Suspense>
        {/* 모드 전환은 로그인(Codex) 연동 후 활성화한다. */}
        <span
          aria-disabled="true"
          title="로그인 후 사용할 수 있어요"
          className="hidden h-10 items-center gap-1.5 rounded-chip border border-line px-4 text-sm font-semibold text-text-disabled lg:flex"
        >
          <ArrowLeftRight aria-hidden size={16} />
          주최자 모드
        </span>
      </div>
    </header>
  );
}
