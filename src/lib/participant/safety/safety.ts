// 신고·차단 읽기 (서버 전용). 시연은 쿠키, 운영은 서버가 이미 거른 결과를 쓰므로 거르기 기록이 비어 있다.
import { cookies } from "next/headers";
import { connection } from "next/server";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { loadLiveBlocks, resolveLiveTarget } from "@/lib/participant/api/live-p2";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_SAFETY_COOKIE, EMPTY_SAFETY, isReportTarget, NO_FILTER, parseSafetyStore, toFilter, type SafetyFilter, type SafetyState } from "./store";
import { getChatStore } from "@/lib/participant/chat/source";
import { getCommunityPosts } from "@/lib/participant/community/source";
import { resolveTarget } from "./targets";

/** 현재 시연용 이용자의 차단·신고 기록 (비로그인은 빈 기록) */
export async function getMySafety(): Promise<SafetyState> {
  if (isLiveData()) return EMPTY_SAFETY;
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
  if (isLiveData()) {
    const persona = await getDemoPersona();
    return { target: isReportTarget(target) ? await resolveLiveTarget(target) : null, persona, safety: EMPTY_SAFETY };
  }
  const now = Date.now();
  const [persona, safety] = await Promise.all([getDemoPersona(), getMySafety()]);
  return { target: resolveTarget(target, now, await getCommunityPosts(now), await getChatStore()), persona, safety };
}

/** 마이 > 차단한 사용자. key는 해제 요청에 보내는 값(시연: 닉네임, 운영: blocked_user_id) */
export async function loadBlockedUsers(): Promise<{ key: string; nickname: string }[]> {
  await connection();
  if (isLiveData()) return loadLiveBlocks();
  return (await getMySafety()).blocked.map((nickname) => ({ key: nickname, nickname }));
}
