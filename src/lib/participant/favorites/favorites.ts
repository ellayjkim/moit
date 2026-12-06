// 시연용 관심 저장 읽기 (서버 전용).
import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { DEMO_FAVORITES_COOKIE, parseFavoriteStore, savedIdsFor } from "./store";

/** 현재 시연용 이용자의 저장한 행사 id (비로그인은 빈 목록) */
export async function getSavedEventIds(): Promise<string[]> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return [];
  if (isLiveData()) return persona.saved_event_ids ?? [];
  const store = parseFavoriteStore((await cookies()).get(DEMO_FAVORITES_COOKIE)?.value);
  return savedIdsFor(store, persona.id, persona.saved_event_ids ?? []);
}
