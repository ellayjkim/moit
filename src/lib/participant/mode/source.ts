// 현재 모드 읽기 (서버 전용). 로그인 연동 후에는 세션 이용자 기준으로 판단한다.
import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { MODE_COOKIE, parseMode, type AppMode } from "@/lib/shared/mode/mode";

export async function getMode(): Promise<{ mode: AppMode; loggedIn: boolean }> {
  const [persona, store] = await Promise.all([getDemoPersona(), cookies()]);
  const loggedIn = persona.viewer !== null;
  return { mode: parseMode(store.get(MODE_COOKIE)?.value, loggedIn), loggedIn };
}
