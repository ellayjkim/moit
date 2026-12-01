// 홈 데이터 로드 (서버 컴포넌트에서만 호출).
import { connection } from "next/server";
import { getActiveAds, getPublicEvents, getViewer } from "@/lib/participant/events/source";
import { buildHomeView, type HomeQuery } from "./build-home";

export async function loadHome(query: HomeQuery) {
  // 판정은 요청 시각 기준이므로 정적 셸 밖(요청 시점)에서 계산한다.
  await connection();
  const now = Date.now();
  const [events, ads, viewer] = await Promise.all([getPublicEvents(now), getActiveAds(), getViewer()]);
  return { view: buildHomeView(events, viewer, query, now), ad: ads[0] ?? null };
}
