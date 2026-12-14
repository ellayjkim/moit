// 마이 데이터 로드 (서버 컴포넌트에서만 호출).
import { connection } from "next/server";
import { getDemoPersona, getMyApplications, getMyRecordEvents, getMySavedProfile } from "@/lib/participant/events/source";
import { buildSavedList } from "@/lib/participant/favorites/build-saved";
import { getSavedEventIds } from "@/lib/participant/favorites/favorites";
import { universityName } from "@/lib/participant/codes";
import { currentProfile } from "@/lib/participant/profile/store";
import { toKstDate } from "@/lib/shared/event-state/kst";
import { buildMeView } from "./build-me";

export async function loadMe() {
  await connection();
  const now = Date.now();
  // 신청 내역에는 지난 행사도 있어야 하므로 종료 행사를 포함한 목록에서 찾는다.
  // 로그인·DB 연동 후에는 본인 applications와 해당 events를 직접 조회한다.
  const [persona, events, savedIds, prefs, applications] = await Promise.all([
    getDemoPersona(),
    getMyRecordEvents(now),
    getSavedEventIds(),
    getMySavedProfile(),
    getMyApplications(),
  ]);
  const saved = buildSavedList(persona.viewer, events, savedIds, now);
  return buildMeView({ ...persona, saved: prefs, applications }, events, now, saved.length);
}

export async function loadSaved() {
  await connection();
  const now = Date.now();
  const [persona, events, savedIds] = await Promise.all([getDemoPersona(), getMyRecordEvents(now), getSavedEventIds()]);
  return { loggedIn: persona.viewer !== null, items: buildSavedList(persona.viewer, events, savedIds, now) };
}

/** 맞춤 조건 수정 화면 (비로그인은 null) */
export async function loadPreferences() {
  await connection();
  const persona = await getDemoPersona();
  if (!persona.viewer) return null;
  return (await getMySavedProfile()) ?? { interests: null, preferred_regions: null, preferred_max_fee: null };
}

/** 프로필 편집 화면 (비로그인은 null). 생년월일은 본인 화면에만 내려보낸다. */
export async function loadProfileForm() {
  await connection();
  const persona = await getDemoPersona();
  const current = currentProfile(persona);
  if (!persona.viewer || !current) return null;
  return {
    profile: current,
    verifiedStudent: persona.viewer.student_verified,
    verifiedSchool: universityName(persona.viewer.verified_university),
    today: toKstDate(Date.now()),
  };
}
