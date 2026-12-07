"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Map, User, Users, type LucideIcon } from "lucide-react";

// 개인 사용자 5탭 (UI_GUIDE 3장). 주최자 모드 탭은 모드 전환 작업에서 공통 컴포넌트로 옮긴다.
const TABS: ReadonlyArray<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/", label: "지도", icon: Map },
  { href: "/home", label: "홈", icon: House },
  { href: "/community", label: "커뮤니티", icon: Users },
  { href: "/calendar", label: "캘린더", icon: CalendarDays },
  { href: "/me", label: "마이", icon: User },
];

function isActive(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** 모바일 하단 5탭 */
export function BottomTabBar() {
  return <BottomTabBarView pathname={usePathname()} />;
}

/**
 * 활성 표시 없는 하단 탭. 동적 주소에서 usePathname()은 Suspense 안에서만 쓸 수 있어
 * (cacheComponents) 정적 셸의 fallback으로 쓴다.
 */
export function BottomTabBarView({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-screen-md">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? "text-brand-purple" : "text-text-subtle"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-chip ${
                    active ? "bg-lavender" : ""
                  }`}
                >
                  <Icon aria-hidden size={20} strokeWidth={active ? 2 : 1.75} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** PC 가로 메뉴 (같은 목적지·활성 상태) */
export function DesktopTabNav() {
  return <DesktopTabNavView pathname={usePathname()} />;
}

/** 활성 표시 없는 PC 메뉴 (Suspense fallback용) */
export function DesktopTabNavView({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="주요 메뉴" className="hidden lg:block">
      <ul className="flex gap-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-1.5 rounded-chip px-4 text-sm font-semibold ${
                  active ? "bg-lavender text-brand-purple" : "text-text-muted hover:bg-surface-muted"
                }`}
              >
                <Icon aria-hidden size={16} strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
