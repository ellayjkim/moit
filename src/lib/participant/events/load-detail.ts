// 행사 상세 데이터 로드 (서버 컴포넌트·generateMetadata에서만 호출).
import { connection } from "next/server";
import { buildEventDetailView } from "./build-detail";
import { getMyApplications, getPublicEventById, getViewer } from "./source";

export async function loadEventDetail(id: string) {
  // 판정은 요청 시각 기준이므로 요청 시점에 계산한다.
  await connection();
  const now = Date.now();
  const [event, viewer, mine] = await Promise.all([getPublicEventById(id, now), getViewer(), getMyApplications()]);
  if (!event) return null;
  const view = buildEventDetailView(event, viewer, now);
  if (!view) return null;
  // 내 신청 상태 (시연: 쿠키 포함). 연동 후에는 내 신청 조회 API 응답을 쓴다.
  const app = mine.find((a) => a.event_id === id);
  return { ...view, myApplication: app && app.status !== "canceled" ? app.status : null };
}
