"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_PERSONAS } from "@/lib/participant/demo/personas";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { errorText } from "@/lib/participant/api/map";
import { correctMyBirthDate, updateMyProfile } from "@/lib/supabase/g1";
import { currentProfile, DEMO_PROFILE_COOKIE, parseProfileStore, profileFromForm, type ProfileOverride } from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;

export interface ProfileFormState {
  errors: string[];
}

/**
 * 프로필 저장 (Server Action). 같은 규칙으로 서버에서 다시 검사한다.
 * 운영은 Codex updateMyProfile(닉네임·학교·학적)과 correctMyBirthDate(생년월일 정정), 시연은 쿠키.
 */
export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const now = Date.now();
  const persona = await getDemoPersona();
  const current = currentProfile(persona);
  if (!persona.viewer || !current) return { errors: ["로그인하면 프로필을 고칠 수 있어요."] };

  if (isLiveData()) return saveLiveProfile(formData, current, persona.viewer.student_verified, now);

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

/** 운영 프로필 저장. 닉네임 중복은 서버가 확인한다(VALIDATION_ERROR) */
async function saveLiveProfile(formData: FormData, current: ProfileOverride, verifiedStudent: boolean, now: number): Promise<ProfileFormState> {
  const result = profileFromForm(formData, current, { verifiedStudent, takenNicknames: [], now });
  if (!result.value) return { errors: result.errors };
  const next = result.value;
  const saved = await updateMyProfile(
    { nickname: next.nickname, university: next.university, ...(verifiedStudent ? {} : { student_status: next.student_status }) },
    true,
  );
  if ("error" in saved) {
    return { errors: [saved.error.code === "VALIDATION_ERROR" ? "닉네임이 이미 쓰이고 있거나 입력값이 맞지 않아요." : errorText(saved.error.code)] };
  }
  if (next.birth_date && next.birth_date !== current.birth_date) {
    const corrected = await correctMyBirthDate(next.birth_date, true);
    if ("error" in corrected) return { errors: [errorText(corrected.error.code)] };
  }
  redirect("/me?profile=saved");
}

/** 시연용 기본 프로필로 되돌리기 (시연 전용) */
export async function resetProfile() {
  if (isLiveData()) redirect("/me/profile");
  const persona = await getDemoPersona();
  const store = await cookies();
  const all = parseProfileStore(store.get(DEMO_PROFILE_COOKIE)?.value, Date.now());
  delete all[persona.id];
  store.set(DEMO_PROFILE_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  redirect("/me/profile");
}
