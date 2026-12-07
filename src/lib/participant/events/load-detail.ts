// 행사 상세 데이터 로드 (서버 컴포넌트·generateMetadata에서만 호출).
import { connection } from "next/server";
import { buildEventDetailView } from "./build-detail";
import { getPublicEventById, getViewer } from "./source";

export async function loadEventDetail(id: string) {
  // 판정은 요청 시각 기준이므로 요청 시점에 계산한다.
  await connection();
  const now = Date.now();
  const [event, viewer] = await Promise.all([getPublicEventById(id, now), getViewer()]);
  if (!event) return null;
  return buildEventDetailView(event, viewer, now);
}
