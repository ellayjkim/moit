// 홈 데이터 로드 (서버 컴포넌트에서만 호출).
import { connection } from "next/server";
import { getActiveAds, getPublicEvents, getDemoPersona, getSavedPreferences, getViewer } from "@/lib/participant/events/source";
import { summarizePreferences } from "@/lib/participant/me/build-me";
import { buildHomeView, type HomeQuery } from "./build-home";

export async function loadHome(query: HomeQuery) {
  // 판정은 요청 시각 기준이므로 정적 셸 밖(요청 시점)에서 계산한다.
  await connection();
  const now = Date.now();
  const [events, ads, viewer, saved, persona] = await Promise.all([
    getPublicEvents(now),
    getActiveAds(),
    getViewer(),
    getSavedPreferences(),
    getDemoPersona(),
  ]);
  return {
    view: buildHomeView(events, viewer, query, now, saved),
    ad: ads[0] ?? null,
    canFilter: viewer !== null && saved !== null,
    summary: persona.saved ? summarizePreferences(persona.saved) : null,
  };
}
