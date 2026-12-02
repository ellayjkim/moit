"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_PREFERENCES_COOKIE, parsePreferenceStore, preferencesFromForm } from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;

/** 맞춤 조건 저장 (Server Action, 시연용). 로그인한 시연용 이용자만. 연동 후에는 profiles 수정 API로 바꾼다. */
export async function savePreferences(formData: FormData) {
  const persona = await getDemoPersona();
  if (!persona.viewer) redirect("/me");
  const store = await cookies();
  const all = parsePreferenceStore(store.get(DEMO_PREFERENCES_COOKIE)?.value);
  all[persona.id] = preferencesFromForm(formData);
  store.set(DEMO_PREFERENCES_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me");
}

/** 처음 조건으로 되돌리기 */
export async function resetPreferences() {
  const persona = await getDemoPersona();
  const store = await cookies();
  const all = parsePreferenceStore(store.get(DEMO_PREFERENCES_COOKIE)?.value);
  delete all[persona.id];
  store.set(DEMO_PREFERENCES_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me/preferences");
}
