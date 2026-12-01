// 개인 사용자 목록 데이터 조회 창구.
// 지금은 시연용 가상 데이터를 돌려준다. Codex의 공개 행사 조회(공개 조건 단일 함수·뷰)와
// 활성 광고 조회가 준비되면 이 파일만 Supabase 조회로 바꾸고 화면 코드는 그대로 둔다.
// 서버 컴포넌트에서만 호출한다(생년월일 등 판정용 정보를 다루므로 클라이언트에서 import 금지).
import type { Viewer } from "@/lib/shared/eligibility/types";
import { buildMockAds, buildMockEvents } from "./mock-events";
import type { BrandAd, ParticipantEvent } from "./types";

export async function getPublicEvents(now: number): Promise<ParticipantEvent[]> {
  return buildMockEvents(now);
}

export async function getActiveAds(): Promise<BrandAd[]> {
  return buildMockAds();
}

/**
 * 세션 이용자의 판정용 정보. 로그인(Codex)이 준비되기 전에는 비로그인(null).
 * 생년월일은 서버 판정에만 쓰고 화면으로 내려보내지 않는다.
 */
export async function getViewer(): Promise<Viewer | null> {
  return null;
}

export async function getPublicEventById(id: string, now: number): Promise<ParticipantEvent | null> {
  return (await getPublicEvents(now)).find((e) => e.id === id) ?? null;
}
