// 시연용 신고·차단 읽기 (서버 전용).
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_SAFETY_COOKIE, EMPTY_SAFETY, NO_FILTER, parseSafetyStore, toFilter, type SafetyFilter, type SafetyState } from "./store";
import { getChatStore } from "@/lib/participant/chat/source";
import { getCommunityPosts } from "@/lib/participant/community/source";
import { resolveTarget } from "./targets";

/** 현재 시연용 이용자의 차단·신고 기록 (비로그인은 빈 기록) */
export async function getMySafety(): Promise<SafetyState> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return EMPTY_SAFETY;
  return parseSafetyStore((await cookies()).get(DEMO_SAFETY_COOKIE)?.value)[persona.id] ?? EMPTY_SAFETY;
}

export async function getMySafetyFilter(): Promise<SafetyFilter> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return NO_FILTER;
  return toFilter(await getMySafety());
}

/** 신고 화면 데이터: 대상 확인 + 이용자 + 내 신고 기록 */
export async function loadReport(target: unknown) {
  await connection();
  const now = Date.now();
  const [persona, safety] = await Promise.all([getDemoPersona(), getMySafety()]);
  return { target: resolveTarget(target, now, await getCommunityPosts(now), await getChatStore()), persona, safety };
}
