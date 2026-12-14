import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";

/**
 * 공통 헤더 틀 (UI_GUIDE 3장). 개인 사용자·주최자 화면이 함께 쓴다. 표시 전용 — 모드·세션을 읽지 않는다.
 * - 모바일: 워드마크 헤더(약 56px, 알림 아이콘 없음). PC: 워드마크 + 가로 메뉴(nav) + 검색(1280px 이상) + 오른쪽 버튼(actions).
 * - nav에는 DesktopTabNav(@/components/shared/TabNav), actions에는 모드 전환 버튼 등을 넣는다.
 * - 모드를 읽어 채운 완성본은 @/components/participant/AppHeader.
 */
export function AppHeaderShell({
  nav,
  actions,
  search = true,
}: {
  nav: ReactNode;
  actions?: ReactNode;
  /** PC 행사 검색창(/home?q=) 표시 여부 */
  search?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-screen-xl items-center gap-3 px-4 lg:h-16 lg:gap-4 lg:px-6 xl:gap-6">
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
        {nav}
        <div className="flex-1" />
        {search && (
          // 1024~1279px에서는 메뉴·버튼이 줄바꿈되지 않도록 검색창을 숨긴다(모바일처럼 각 화면의 검색 사용)
          <form action="/home" role="search" className="hidden xl:block">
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
        )}
        {actions}
      </div>
    </header>
  );
}
