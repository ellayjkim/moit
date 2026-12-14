"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  House,
  LayoutDashboard,
  Map,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { isTabActive, type NavTab, type TabIcon } from "@/lib/shared/mode/mode";

// 모드별 5탭 (UI_GUIDE 3장). 탭 목록은 서버(ModeNav)가 모드 쿠키를 읽어 넘긴다.
// 개인 사용자·주최자 화면이 함께 쓰는 공통 내비게이션(표시 전용). 모드를 읽지 않고 탭 목록만 받는다.
// 모드에 맞는 탭은 tabsFor(mode)(@/lib/shared/mode/mode)로 만든다.
const ICONS: Record<TabIcon, LucideIcon> = {
  map: Map,
  home: House,
  community: Users,
  calendar: CalendarDays,
  me: User,
  dashboard: LayoutDashboard,
  events: ClipboardList,
};

const NOT_READY = "준비 중";

/** 모바일 하단 5탭 */
export function BottomTabBar({ tabs }: { tabs: NavTab[] }) {
  return <BottomTabBarView tabs={tabs} pathname={usePathname()} />;
}

/**
 * 하단 탭. tabs가 null이면 모드를 읽는 동안의 자리 표시(높이만 유지)다.
 * 동적 주소에서 usePathname()은 Suspense 안에서만 쓸 수 있어(cacheComponents) pathname 없이도 그린다.
 */
export function BottomTabBarView({ tabs, pathname }: { tabs: NavTab[] | null; pathname: string | null }) {
  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-screen-md">
        {tabs?.map(({ href, label, icon, ready }) => {
          const Icon = ICONS[icon];
          const active = ready && isTabActive(pathname, href);
          const inner = (
            <>
              <span className={`flex h-7 w-12 items-center justify-center rounded-chip ${active ? "bg-lavender" : ""}`}>
                <Icon aria-hidden size={20} strokeWidth={active ? 2 : 1.75} />
              </span>
              {label}
            </>
          );
          const base = "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold";
          return (
            <li key={href} className="flex-1">
              {ready ? (
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`${base} ${active ? "text-brand-purple" : "text-text-subtle"}`}
                >
                  {inner}
                </Link>
              ) : (
                <span aria-disabled="true" aria-label={`${label} (${NOT_READY})`} className={`${base} text-text-disabled`}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** PC 가로 메뉴 (같은 목적지·활성 상태) */
export function DesktopTabNav({ tabs }: { tabs: NavTab[] }) {
  return <DesktopTabNavView tabs={tabs} pathname={usePathname()} />;
}

/** PC 메뉴. tabs가 null이면 자리 표시 */
export function DesktopTabNavView({ tabs, pathname }: { tabs: NavTab[] | null; pathname: string | null }) {
  return (
    <nav aria-label="주요 메뉴" className="hidden flex-none lg:block">
      <ul className="flex min-h-10 gap-1">
        {tabs?.map(({ href, label, icon, ready }) => {
          const Icon = ICONS[icon];
          const active = ready && isTabActive(pathname, href);
          const base = "flex h-10 items-center gap-1.5 whitespace-nowrap rounded-chip px-3 text-sm font-semibold xl:px-4";
          return (
            <li key={href}>
              {ready ? (
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`${base} ${active ? "bg-lavender text-brand-purple" : "text-text-muted hover:bg-surface-muted"}`}
                >
                  <Icon aria-hidden size={16} strokeWidth={1.75} />
                  {label}
                </Link>
              ) : (
                <span aria-disabled="true" aria-label={`${label} (${NOT_READY})`} className={`${base} text-text-disabled`}>
                  <Icon aria-hidden size={16} strokeWidth={1.75} />
                  {label}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
