"use server";

import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_FAVORITES_COOKIE, parseFavoriteStore, savedIdsFor, toggleId } from "./store";

/** 관심 저장·해제 (Server Action, 시연용). 로그인한 시연용 이용자만. 연동 후에는 favorites API로 바꾼다. */
export async function toggleFavorite(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  if (!eventId || eventId.length > 80) return;
  const persona = await getDemoPersona();
  if (!persona.viewer) return;

  const store = await cookies();
  const all = parseFavoriteStore(store.get(DEMO_FAVORITES_COOKIE)?.value);
  all[persona.id] = toggleId(savedIdsFor(all, persona.id, persona.saved_event_ids ?? []), eventId);
  store.set(DEMO_FAVORITES_COOKIE, JSON.stringify(all), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
}
