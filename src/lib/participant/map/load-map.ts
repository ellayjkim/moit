// 지도 데이터 로드 (서버 컴포넌트에서만 호출).
import { connection } from "next/server";
import { getPublicEvents, getDemoPersona, getSavedPreferences, getViewer } from "@/lib/participant/events/source";
import { getSavedEventIds } from "@/lib/participant/favorites/favorites";
import { summarizePreferences } from "@/lib/participant/me/build-me";
import type { ListQuery } from "@/lib/participant/list/classify-events";
import { buildMapView } from "./build-map";

export async function loadMap(query: ListQuery) {
  // 판정은 요청 시각 기준이므로 요청 시점에 계산한다.
  await connection();
  const now = Date.now();
  const [events, viewer, saved, persona, savedIds] = await Promise.all([
    getPublicEvents(now),
    getViewer(),
    getSavedPreferences(),
    getDemoPersona(),
    getSavedEventIds(),
  ]);
  return {
    view: buildMapView(events, viewer, query, now, saved, savedIds),
    loggedIn: viewer !== null,
    canFilter: viewer !== null && saved !== null,
    summary: persona.saved ? summarizePreferences(persona.saved) : null,
  };
}
