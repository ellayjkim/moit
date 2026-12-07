// 운영 데이터 스위치 (서버 설정). 시연 모드가 꺼져 있고 Supabase 공개 설정이 있을 때만 실제 API를 쓴다.
// - 시연 모드(확인된 비운영 + MOIT_DEMO_MODE=true): 시연 데이터·시연용 이용자 (지금 Preview·로컬)
// - 운영 데이터: Codex 서버 함수(@/lib/supabase/f1-server, g1, @/lib/organizer/ads)
// - 둘 다 아님(Supabase 미설정): 시연 행사만 보이고 비로그인 (기존 동작)
import { isDemoMode, isPresentationMode } from "@/lib/participant/demo/demo-mode";

type Env = Record<string, string | undefined>;

export function isLiveData(env: Env = process.env): boolean {
  return !isDemoMode(env) && Boolean(env.NEXT_PUBLIC_SUPABASE_URL) && Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** '시연용 이용자·예시 기록' 같은 시연 안내를 보일지. 발표 모드와 운영 데이터에서는 숨긴다 */
export function showsDemoNotice(env: Env = process.env): boolean {
  return !isPresentationMode(env) && !isLiveData(env);
}
