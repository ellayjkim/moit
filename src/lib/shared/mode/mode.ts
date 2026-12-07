// 개인 사용자 ↔ 주최자 모드 (화면 표시용). 모드 쿠키는 권한의 근거가 아니다(DEVELOPMENT_RULES 1장).
// 클라이언트 컴포넌트에서도 import하므로 서버 전용 코드를 넣지 않는다.

export type AppMode = "participant" | "organizer";

export const MODE_COOKIE = "moit_mode";

/**
 * Codex 주최자 화면(/organizer, /organizer/events, /organizer/calendar)이 있으면 true.
 * 2026-12-07: Codex 통합 브랜치(feature/organizer-integration-pr-prep)를 합친 브랜치에서 켰다 — 그 브랜치가 main에 들어간 뒤에만 병합한다.
 * false로 두면 주최자 전용 탭·메뉴는 '준비 중'으로 비활성화해 404로 보내지 않는다.
 */
export const ORGANIZER_PAGES_READY = true;

export type TabIcon = "map" | "home" | "community" | "calendar" | "me" | "dashboard" | "events";

export interface NavTab {
  href: string;
  label: string;
  icon: TabIcon;
  /** false면 아직 화면이 없어 비활성 */
  ready: boolean;
}

/** 로그인하지 않았으면 항상 개인 사용자 모드 */
export function parseMode(raw: string | undefined, loggedIn: boolean): AppMode {
  return loggedIn && raw === "organizer" ? "organizer" : "participant";
}

/** 모드별 5탭 (UI_GUIDE 3장 표). 커뮤니티·마이는 양 모드 공용 */
export function tabsFor(mode: AppMode, organizerReady = ORGANIZER_PAGES_READY): NavTab[] {
  if (mode === "participant") {
    return [
      { href: "/", label: "지도", icon: "map", ready: true },
      { href: "/home", label: "홈", icon: "home", ready: true },
      { href: "/community", label: "커뮤니티", icon: "community", ready: true },
      { href: "/calendar", label: "캘린더", icon: "calendar", ready: true },
      { href: "/me", label: "마이", icon: "me", ready: true },
    ];
  }
  return [
    { href: "/organizer", label: "대시보드", icon: "dashboard", ready: organizerReady },
    { href: "/organizer/events", label: "행사 관리", icon: "events", ready: organizerReady },
    { href: "/community", label: "커뮤니티", icon: "community", ready: true },
    { href: "/organizer/calendar", label: "캘린더", icon: "calendar", ready: organizerReady },
    { href: "/me", label: "마이", icon: "me", ready: true },
  ];
}

/** 탭 활성 여부. '/'와 '/organizer'는 하위 경로가 다른 탭에 속하므로 정확히 같을 때만 */
export function isTabActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/" || href === "/organizer") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function parseTargetMode(raw: unknown): AppMode | null {
  return raw === "organizer" || raw === "participant" ? raw : null;
}

/** 전환 후 이동할 곳: 주최자는 대시보드(준비 전이면 마이), 개인 사용자는 기본 진입 지도 */
export function pathAfterSwitch(mode: AppMode, organizerReady = ORGANIZER_PAGES_READY): string {
  if (mode === "participant") return "/";
  return organizerReady ? "/organizer" : "/me?mode=switched";
}

export const MODE_LABEL: Record<AppMode, string> = {
  participant: "개인 사용자 모드",
  organizer: "주최자 모드",
};
