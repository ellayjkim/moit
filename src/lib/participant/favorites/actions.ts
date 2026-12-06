"use server";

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
    await setFavorite(eventId, !saved, true);
    return;
  }

  const store = await cookies();
  const all = parseFavoriteStore(store.get(DEMO_FAVORITES_COOKIE)?.value);
  all[persona.id] = toggleId(savedIdsFor(all, persona.id, persona.saved_event_ids ?? []), eventId);
  store.set(DEMO_FAVORITES_COOKIE, JSON.stringify(all), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
}
