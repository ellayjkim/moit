"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { setFavorite } from "@/lib/supabase/g1";
import { DEMO_FAVORITES_COOKIE, parseFavoriteStore, savedIdsFor, toggleId } from "./store";

/** 관심 저장·해제 (Server Action). 로그인한 이용자만. 운영은 Codex setFavorite, 시연은 쿠키. */
export async function toggleFavorite(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId || eventId.length > 80) return;
  const persona = await getDemoPersona();
  if (!persona.viewer) return;
  if (isLiveData()) {
    const saved = (persona.saved_event_ids ?? []).includes(eventId);
    const result = await setFavorite(eventId, !saved, true);
    // 실패해도 화면은 다시 읽은 실제 저장 상태를 보여 준다. 원인 확인용으로 코드만 남긴다(개인정보 없음).
    if ("error" in result) console.warn(`[participant] setFavorite 실패: ${result.error.code}`);
    // 시연은 쿠키를 바꿔 화면이 다시 그려지지만, 운영은 DB만 바뀌므로 직접 새로 그린다.
    refresh();
    return;
  }

  const store = await cookies();
  const all = parseFavoriteStore(store.get(DEMO_FAVORITES_COOKIE)?.value);
  all[persona.id] = toggleId(savedIdsFor(all, persona.id, persona.saved_event_ids ?? []), eventId);
  store.set(DEMO_FAVORITES_COOKIE, JSON.stringify(all), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
}
