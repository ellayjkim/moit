// 운영 API 연동 계약 — Codex 공식 타입(@/types/g1-contract, @/lib/organizer/ads) 재수출.
// 화면 코드가 쓰던 이름은 그대로 두고 실체만 공식 타입으로 바꿨다(2026-12-07, Codex 원격 9568b0f 기준).
// 서버 함수: @/lib/supabase/f1-server(listPublicEvents·getPublicEvent), @/lib/supabase/g1(세션·프로필·신청·관심),
// @/lib/organizer/ads(listActiveAds). 결과는 Result<T>이고 오류는 메시지가 아니라 code로 분기한다.

import type {
  AgeCheck,
  ApplicationAvailability,
  ApplicationDto,
  ApplicationRecordDto,
  ApplicationStatus,
  Category,
  ChatAccessDto,
  EventStatus,
  MyProfileDto,
  MyProfilePatch,
  PublicEventDto,
  ServerEventDecision,
} from "@/types/g1-contract";

import type { Id, IsoTime } from "@/types/g1-contract";
export type { ErrorCode, Id, IsoTime, LocalDate, Page, Result } from "@/types/g1-contract";
export type { AdSummary } from "@/lib/organizer/ads";

export type ApiCategory = Category;
export type ApiEventStatus = EventStatus;
export type ApiApplicationStatus = ApplicationStatus;
export type ApiAgeCheck = AgeCheck;
/** 행사 접수 상태 (내 신청이 아니다). F1 ApplicationState와 값이 같다 */
export type ApiApplicationAvailability = ApplicationAvailability;

export type Session = { user_id: Id; profile_complete: boolean };

export type ApiPreferences = Pick<MyProfileDto, "interests" | "preferred_regions" | "preferred_max_fee">;
export type MyProfile = MyProfileDto;
export type ProfilePatch = MyProfilePatch;

export type Summary = Omit<ApplicationRecordDto["event"], "visibility">;
export type Favorite = { event_id: Id; created_at: IsoTime; event: Summary };

export type Application = ApplicationDto;
export type ApplicationRecord = ApplicationRecordDto;
export type ChatAccess = ChatAccessDto;

/** 판정 전 공개 행사 필드 */
export type EventCandidate = Omit<PublicEventDto, keyof ServerEventDecision>;

/**
 * 최종 공개 행사 DTO (listPublicEvents·getPublicEvent). 서버가 승인·공개·live와 주류 연령 미달 제외를 먼저 적용하고
 * 세션 이용자 기준 F1 결과를 붙인다. application = 행사 접수 상태(ApplicationAvailability | null, 종료·취소는 null),
 * availability = "available" | "unavailable"(application이 null이면 unavailable). 이유 코드는 F1 ReasonCode.
 */
export type PublicEvent = PublicEventDto;

/** 후속 구현 계약 (확정 정책) */
export type SubmitApplication = { event_id: Id; age_notice_acknowledged: boolean };
export type ReportBody = {
  target_type: "community_post" | "community_comment" | "event_message";
  target_id: Id;
  reason: "spam" | "abuse" | "privacy" | "sexual" | "scam" | "other";
  /** 최대 500자 */
  detail?: string;
};
export type ReportReceipt = { id: Id; status: "pending"; created_at: IsoTime };
export type Block = { blocked_user_id: Id; nickname: string; created_at: IsoTime };
export type Attendance = { event_id: Id; created_at: IsoTime };
