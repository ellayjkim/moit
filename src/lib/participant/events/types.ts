import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { EligibilityEvent, EligibilityOutput } from "@/lib/shared/eligibility/types";

/**
 * 포스터 표시. 실제 행사는 이미지(원본 비율 유지, contain),
 * 포스터가 없는 행사와 시연용 가상 행사는 토큰 색 블록으로 대신한다.
 */
export type PosterView =
  | { kind: "image"; url: string; alt: string }
  | { kind: "block"; tone: PosterTone; kicker: string; headline: string };

export type PosterTone = "purple" | "charcoal" | "lavender" | "muted" | "lime";

/**
 * 개인 사용자 목록에서 쓰는 행사 1건.
 * 판정 필드는 EligibilityEvent 그대로, 표시 필드는 DATA_CONTRACT 확정 전 가칭이다.
 */
export interface ParticipantEvent extends EligibilityEvent {
  id: string;
  title: string;
  organizer_name: string | null;
  venue_name: string | null;
  poster: PosterView;
  /** 외부 신청 링크 (채널 external) */
  application_url: string | null;
  /** 공식 안내: 주최자 SNS·공지 링크 */
  official_url: string | null;
  /** 최종 수정 시각 */
  updated_at: string | null;
  /** 실제 정상 종료 처리 시각 (예정 종료 end_at과 별개, Codex 기록). 번개팟 쓰기·보관 기준 */
  ended_at: string | null;
  /** 좌표 (DATA_CONTRACT 제안: latitude/longitude). 없으면 지도에 핀을 만들지 않는다 */
  latitude: number | null;
  longitude: number | null;
  /** 시연용 가상 행사 — 실제 행사와 구분해 표시한다 */
  is_demo: boolean;
  /** 팀 내부 확인용 실제 행사(수집 시트). MOIT_INTERNAL_DATA=true인 보호된 배포에서만 쓴다 */
  is_internal?: boolean;
  /** 날짜만 알고 시각을 모름 — 시각을 표시하지 않고 '시간 확인 필요'로 보여 준다 */
  time_unknown?: boolean;
  /** 시연용 데이터 설명 (상세 화면의 '시연용' 안내) */
  demo_note?: string;
  /**
   * 운영 최종 DTO의 서버 F1 판정(세션 이용자 기준). 있으면 화면 계산보다 우선한다(judgeEvent).
   * 클라이언트 계산은 화면 보조일 뿐 권한의 근거가 아니다.
   */
  server_judgement?: EligibilityOutput;
  /**
   * 운영 API에서 온 행사(eventFromPublic)만 있다. 서버가 준 접수 가능 여부를 신청 버튼에 쓰고,
   * 로그인은 /auth/login으로 보낸다. 운영 신청 제출(F4)은 공동 승인 전까지 닫는다.
   */
  live?: { availability: "available" | "unavailable" };
  /**
   * 공개 조회에 없는 내 신청 행사(비공개·검수 중·취소)를 신청 응답의 요약으로만 만든 기록.
   * 상세 링크를 만들지 않고 마이·캘린더 기록에만 쓴다.
   */
  record_only?: { visibility: "published" | "under_review" | "unavailable" };
}

/** 브랜드 광고 (등록·노출 관리는 Codex, Claude는 활성 광고 노출만) */
export interface BrandAd {
  id: string;
  kicker: string;
  title: string;
  body: string;
  /** 클릭 시 이동. 없으면 링크 없음 */
  link_url: string | null;
  /** 광고 이미지 (운영: 단기 서명 URL — 저장·장기 캐시 금지). 없으면 글자 배너 */
  image_url?: string | null;
  is_demo: boolean;
}

/**
 * 데이터 구분 배지 문구: 시연용 가상 행사 / 내부 확인용 실제 행사 / 실제 공개 행사(null).
 * 발표 모드(MOIT_PRESENTATION_MODE=true)에서는 배지를 숨긴다(null).
 */
export function dataLabelOf(event: { is_demo: boolean; is_internal?: boolean }): string | null {
  if (isPresentationMode()) return null;
  if (event.is_internal) return "내부 확인용";
  return event.is_demo ? "시연용" : null;
}
