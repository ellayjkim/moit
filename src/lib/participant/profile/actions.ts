"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_PERSONAS } from "@/lib/participant/demo/personas";
import { getDemoPersona } from "@/lib/participant/events/source";
import { currentProfile, DEMO_PROFILE_COOKIE, parseProfileStore, profileFromForm } from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;

export interface ProfileFormState {
  errors: string[];
}

/**
 * 프로필 저장 (Server Action, 시연용). 같은 규칙으로 서버에서 다시 검사한다.
 * 연동 후에는 PATCH /api/shared/profile/me, 생년월일은 PATCH /api/shared/profile/me/birth-date 로 바꾼다.
 */
export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const now = Date.now();
  const persona = await getDemoPersona();
  const current = currentProfile(persona);
  if (!persona.viewer || !current) return { errors: ["로그인하면 프로필을 고칠 수 있어요."] };

  const store = await cookies();
  const all = parseProfileStore(store.get(DEMO_PROFILE_COOKIE)?.value, now);
  // 다른 시연용 이용자가 쓰는 닉네임 (기본값 + 이 브라우저에서 바꾼 값)
  const taken = DEMO_PERSONAS.filter((p) => p.id !== persona.id).flatMap((p) => [p.nickname, all[p.id]?.nickname]).filter((n): n is string => !!n);
  const result = profileFromForm(formData, { ...current, ...all[persona.id] }, {
    verifiedStudent: persona.viewer.student_verified,
    takenNicknames: taken,
    now,
  });
  if (!result.value) return { errors: result.errors };

  all[persona.id] = result.value;
  store.set(DEMO_PROFILE_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me?profile=saved");
}

/** 시연용 기본 프로필로 되돌리기 */
export async function resetProfile() {
  const persona = await getDemoPersona();
  const store = await cookies();
  const all = parseProfileStore(store.get(DEMO_PROFILE_COOKIE)?.value, Date.now());
  delete all[persona.id];
  store.set(DEMO_PROFILE_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me/profile");
}
