// 운영 데이터 스위치 (서버 설정). 시연 모드가 꺼져 있고 Supabase 공개 설정이 있을 때만 실제 API를 쓴다.
// - 시연 모드(확인된 비운영 + MOIT_DEMO_MODE=true): 시연 데이터·시연용 이용자 (지금 Preview·로컬)
// - 운영 데이터: Codex 서버 함수(@/lib/supabase/f1-server, g1, @/lib/organizer/ads)
// - 둘 다 아님(Supabase 미설정): 시연 행사만 보이고 비로그인 (기존 동작)
import { isDemoMode, isPresentationMode } from "@/lib/participant/demo/demo-mode";
import { ORGANIZER_PAGES_READY } from "@/lib/shared/mode/mode";

type Env = Record<string, string | undefined>;

export function isLiveData(env: Env = process.env): boolean {
  return !isDemoMode(env) && Boolean(env.NEXT_PUBLIC_SUPABASE_URL) && Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * 주최자 화면을 열어도 되는지. 화면이 있어도(ORGANIZER_PAGES_READY) Supabase가 설정되지 않은 배포(지금 시연 Preview)에서는
 * 주최자 화면이 '접근 권한을 확인해 주세요'만 보여 주고 돌아갈 길이 없으므로 '준비 중'으로 둔다.
 */
export function organizerPagesAvailable(env: Env = process.env): boolean {
  return ORGANIZER_PAGES_READY && Boolean(env.NEXT_PUBLIC_SUPABASE_URL) && Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** '시연용 이용자·예시 기록' 같은 시연 안내를 보일지. 발표 모드와 운영 데이터에서는 숨긴다 */
export function showsDemoNotice(env: Env = process.env): boolean {
  return !isPresentationMode(env) && !isLiveData(env);
}

/**
 * 로그인 화면 주소. 로그인 뒤 돌아올 내부 경로를 next로 넘긴다(Codex /auth/login?next=…, 2026-12-07 회신).
 * 내부 경로(`/`로 시작, `//` 제외)만 붙인다.
 */
export function loginHref(next?: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/auth/login";
  return `/auth/login?next=${encodeURIComponent(next)}`;
}
