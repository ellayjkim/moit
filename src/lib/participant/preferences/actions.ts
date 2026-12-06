"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { preferencesToApi } from "@/lib/participant/api/map";
import { updateMyProfile } from "@/lib/supabase/g1";
import { DEMO_PREFERENCES_COOKIE, parsePreferenceStore, preferencesFromForm } from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;

/** 맞춤 조건 저장 (Server Action). 로그인한 이용자만. 운영은 Codex updateMyProfile, 시연은 쿠키. */
export async function savePreferences(formData: FormData) {
  const persona = await getDemoPersona();
  if (!persona.viewer) redirect("/me");
  if (isLiveData()) {
    await updateMyProfile(preferencesToApi(preferencesFromForm(formData)), true);
    redirect("/me");
  }
  const store = await cookies();
  const all = parsePreferenceStore(store.get(DEMO_PREFERENCES_COOKIE)?.value);
  all[persona.id] = preferencesFromForm(formData);
  store.set(DEMO_PREFERENCES_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me");
}

/** 처음 조건으로 되돌리기 (시연 전용 — 운영에는 '처음 조건'이 없다) */
export async function resetPreferences() {
  if (isLiveData()) redirect("/me/preferences");
  const persona = await getDemoPersona();
  const store = await cookies();
  const all = parsePreferenceStore(store.get(DEMO_PREFERENCES_COOKIE)?.value);
  delete all[persona.id];
  store.set(DEMO_PREFERENCES_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me/preferences");
}
