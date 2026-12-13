// 운영 API 응답 → 화면 모델 (순수 함수). 연동 때 events/source.ts 등 조회 창구만 이 함수들로 바꾸고 화면 코드는 그대로 둔다.
import type { DemoApplication, SavedPreferences } from "@/lib/participant/demo/personas";
import type { BrandAd, ParticipantEvent, PosterView } from "@/lib/participant/events/types";
import type { ReportReason } from "@/lib/participant/safety/store";
import type { P2ErrorCode } from "./p2-contract";
import type { Viewer } from "@/lib/shared/eligibility/types";
import { fromApiCategory, fromApiRegion, safeUrl, toApiCategory } from "./codes";
import type {
  AdSummary,
  ApiApplicationStatus,
  ApiPreferences,
  ApplicationRecord,
  ErrorCode,
  EventCandidate,
  Favorite,
  LocalDate,
  MyProfile,
  PublicEvent,
  ReportBody,
  Result,
} from "./contract";

/** 포스터가 없으면 제목으로 만든 색 블록 */
function posterOf(e: EventCandidate): PosterView {
  const url = safeUrl(e.poster_url);
  return url
    ? { kind: "image", url, alt: `${e.title} 포스터` }
    : { kind: "block", tone: "muted", kicker: "MOIT", headline: e.title.slice(0, 12) };
}

/**
 * 공개 행사 후보 → 화면 행사.
 * 계약에 없는 판정 입력(application_open_confirmed, applications_manually_closed_at, ended_at)은 보수적으로 둔다
 * → 접수 시작일 없는 행사는 '확인 필요', 수동 마감·실제 종료 시각은 최종 DTO(availability 등)가 오면 맞춘다.
 */
export function eventFromCandidate(e: EventCandidate): ParticipantEvent {
  return {
    id: e.id,
    title: e.title,
    organizer_name: e.organizer_name || null,
    venue_name: e.venue,
    poster: posterOf(e),
    application_url: safeUrl(e.application_url),
    official_url: safeUrl(e.sns_url) ?? safeUrl(e.source_url),
    updated_at: e.updated_at,
    ended_at: null,
    latitude: e.latitude,
    longitude: e.longitude,
    is_demo: e.data_scope === "demo",
    status: e.status,
    start_at: e.start_at,
    end_at: e.end_at,
    end_schedule_type: e.end_schedule_type,
    eligibility: e.eligibility,
    eligible_university: e.eligible_university,
    age_policy: e.age_policy,
    alcohol_age_rule_applies: e.alcohol_age_rule_applies,
    organizer_min_age: e.organizer_min_age,
    application_method: e.application_method,
    application_channel: e.application_channel,
    application_start_at: e.application_start_at,
    application_deadline: e.application_deadline,
    application_deadline_is_date_only: e.application_deadline_is_date_only,
    application_open_confirmed: false,
    applications_manually_closed_at: null,
    capacity_limit: e.capacity_limit,
    current_count: e.current_count,
    fee: e.fee,
    category: fromApiCategory(e.category),
    region_code: fromApiRegion(e.region_code),
    promotion: e.promotion,
  };
}

/**
 * 최종 공개 DTO → 화면 행사. 서버 F1 판정을 server_judgement로 실어 화면 계산보다 우선하게 한다(judgeEvent).
 * 주류 연령 미달은 서버가 이미 뺐으므로 hidden은 false. 접수 내부 입력은 공개 응답에 없어 보수적으로 둔다.
 * application은 행사 접수 상태(open·full 등, 종료·취소는 null)이고 availability는 그 요약이라 화면에서는 쓰지 않는다.
 */
export function eventFromPublic(e: PublicEvent): ParticipantEvent {
  return {
    ...eventFromCandidate(e),
    ended_at: e.ended_at ?? null,
    live: { availability: e.availability },
    server_judgement: {
      result: e.eligibility_result,
      reasons: e.eligibility_reasons,
      application: e.application,
      age_check: e.age_check,
      hidden: false,
    },
  };
}

/** 활성 광고 → 화면 배너. 끝난 광고·안전하지 않은 링크는 뺀다 */
export function adsFromApi(ads: readonly AdSummary[], now: number): BrandAd[] {
  return ads.flatMap((a) => {
    const link = safeUrl(a.target_url);
    const image = safeUrl(a.image_url);
    if (!link || !image || !(Date.parse(a.ends_at) > now)) return [];
    return [{ id: a.id, kicker: "BRAND PARTNERSHIP", title: a.title, body: "", link_url: link, image_url: image, is_demo: false }];
  });
}

/**
 * 내 프로필 + 생년월일(별도 조회) → 판정용 이용자.
 * 계약: 검증 캠퍼스가 있으면 캠퍼스 코드, 없으면 검증 대학 코드를 F1에 넘긴다.
 */
export function viewerFromProfile(p: MyProfile, birthDate: LocalDate | null): Viewer {
  const affiliation = p.verified_affiliation;
  return {
    student_status: p.student_status,
    student_verified: p.student_verified,
    verified_university: p.student_verified ? (affiliation?.campus_code ?? affiliation?.university_code ?? p.verified_university) : null,
    birth_date: birthDate,
  };
}

/** 운영 선호 → 화면 저장 선호. 빈 목록은 null(조건 없음), 0은 무료만 */
export function preferencesFromApi(p: ApiPreferences): SavedPreferences {
  const interests = p.interests.map(fromApiCategory);
  const regions = p.preferred_regions.map(fromApiRegion).filter((r): r is string => r !== null);
  return {
    interests: interests.length > 0 ? interests : null,
    preferred_regions: regions.length > 0 ? regions : null,
    preferred_max_fee: p.preferred_max_fee,
  };
}

/** 화면 저장 선호 → PATCH /profile/me 본문 (#26은 Partial<Preferences>만 보낸다) */
export function preferencesToApi(p: SavedPreferences): ApiPreferences {
  return {
    interests: (p.interests ?? []).map(toApiCategory),
    preferred_regions: p.preferred_regions ?? [],
    preferred_max_fee: p.preferred_max_fee,
  };
}

/** 내 신청 → 화면 신청 내역. 취소는 행사 ID가 아니라 신청 ID로 한다(계약) */
export interface MyApplication {
  id: string;
  event_id: string;
  status: ApiApplicationStatus;
  applied_at: string;
  /** 행사가 비공개·검수 중으로 바뀐 경우 요약만 보여 준다 */
  event_visibility: ApplicationRecord["event"]["visibility"];
}

export function applicationsFromApi(records: readonly ApplicationRecord[]): MyApplication[] {
  return records.map((r) => ({ id: r.id, event_id: r.event_id, status: r.status, applied_at: r.created_at, event_visibility: r.event.visibility }));
}

/**
 * 공개 조회에 없는 내 신청 행사 → 기록 전용 화면 행사. 신청 응답의 요약(제목·시작·상태·공개 여부)만 알고,
 * 나머지 조건은 모름으로 둔다. 상세 링크·판정에는 쓰지 않는다.
 */
export function eventFromRecord(r: ApplicationRecord): ParticipantEvent {
  return eventFromSummary(r.event);
}

/** 관심 저장한 행사 중 공개 조회에 없는 것(종료·비공개) → 기록 전용. 저장 응답에는 공개 상태가 없어 unavailable로 둔다. */
export function eventFromFavorite(f: Favorite): ParticipantEvent {
  return eventFromSummary({ ...f.event, visibility: "unavailable" });
}

function eventFromSummary(e: ApplicationRecord["event"]): ParticipantEvent {
  return {
    id: e.id,
    title: e.title,
    organizer_name: null,
    venue_name: null,
    poster: { kind: "block", tone: "muted", kicker: "MOIT", headline: e.title.slice(0, 12) },
    application_url: null,
    official_url: null,
    updated_at: null,
    ended_at: null,
    latitude: null,
    longitude: null,
    is_demo: false,
    status: e.status,
    start_at: e.start_at,
    end_at: null,
    end_schedule_type: "undecided",
    eligibility: "unknown",
    eligible_university: null,
    age_policy: "unknown",
    alcohol_age_rule_applies: false,
    organizer_min_age: null,
    application_method: "unknown",
    application_channel: "unknown",
    application_start_at: null,
    application_deadline: null,
    application_deadline_is_date_only: false,
    application_open_confirmed: false,
    applications_manually_closed_at: null,
    capacity_limit: null,
    current_count: null,
    fee: null,
    category: "other",
    region_code: null,
    promotion: null,
    record_only: { visibility: e.visibility },
  };
}

/** 내 신청 → 시연 신청 내역과 같은 모양 (신청 ID 포함 — 취소에 쓴다) */
export function applicationsToDemo(records: readonly ApplicationRecord[]): DemoApplication[] {
  return records.map((r) => ({ id: r.id, event_id: r.event_id, status: r.status, applied_at: r.created_at }));
}

export function favoriteIdsFromApi(favorites: readonly Favorite[]): string[] {
  return favorites.map((f) => f.event_id);
}

/**
 * 시연 신고 대상 문자열 → POST /reports 본문.
 * 시연 'post:<글>', 'comment:<글>:<댓글>', 'chat:<행사>:<메시지>' → community_post / community_comment / event_message
 */
export function reportBodyFrom(target: string, reason: ReportReason, detail?: string): ReportBody | null {
  const [kind, a, b] = target.split(":");
  const trimmed = detail?.trim().slice(0, 500);
  const extra = trimmed ? { detail: trimmed } : {};
  if (kind === "post" && a && !b) return { target_type: "community_post", target_id: a, reason, ...extra };
  if (kind === "comment" && b) return { target_type: "community_comment", target_id: b, reason, ...extra };
  if (kind === "chat" && b) return { target_type: "event_message", target_id: b, reason, ...extra };
  return null;
}

/** 오류 코드 → 이용자 안내 문구 (메시지가 아니라 코드로 분기한다) */
const ERROR_TEXT: Record<ErrorCode | P2ErrorCode, string> = {
  VALIDATION_ERROR: "입력한 내용을 다시 확인해 주세요.",
  UNAUTHENTICATED: "로그인이 필요해요.",
  FORBIDDEN: "이 작업을 할 수 있는 권한이 없어요.",
  INELIGIBLE: "참여 조건에 맞지 않아 신청할 수 없어요.",
  VERIFICATION_REQUIRED: "대학생 인증 후 신청할 수 있어요.",
  NOT_FOUND: "행사를 찾을 수 없어요. 비공개로 바뀌었을 수 있어요.",
  CONDITION_UNKNOWN: "참여 조건이 아직 확인되지 않아 신청할 수 없어요. 주최자 안내를 확인해 주세요.",
  APPLICATION_CLOSED: "신청이 마감됐어요.",
  DUPLICATE_APPLICATION: "이미 신청한 행사예요.",
  CAPACITY_FULL: "정원이 다 찼어요.",
  MANUALLY_CLOSED: "주최자가 신청을 마감했어요.",
  DEADLINE_PASSED: "신청 기간이 지났어요.",
  NOT_OPEN_YET: "아직 신청 기간이 아니에요.",
  AGE_NOTICE_REQUIRED: "현장 신분증 확인 안내에 동의해 주세요.",
  CHAT_READ_ONLY: "지금은 메시지를 쓸 수 없어요.",
  INTERNAL_ERROR: "잠시 후 다시 시도해 주세요.",
  POLL_CLOSED: "투표가 마감됐어요.",
  POLL_LOCKED: "응답이 있는 투표의 질문과 선택지는 바꿀 수 없어요.",
  RATE_LIMITED: "너무 빨리 보냈어요. 잠시 후 다시 시도해 주세요.",
};

/** 주소(searchParams)로 돌아온 오류 코드를 알려진 코드만 받아들인다. */
export function parseErrorCode(value: unknown): ErrorCode | P2ErrorCode | null {
  return typeof value === "string" && Object.hasOwn(ERROR_TEXT, value) ? (value as ErrorCode | P2ErrorCode) : null;
}

export function errorText(code: ErrorCode | P2ErrorCode): string {
  return ERROR_TEXT[code] ?? ERROR_TEXT.INTERNAL_ERROR;
}

/** Result<T> 풀기: 성공이면 data, 실패면 code와 안내 문구 */
export function unwrap<T>(result: Result<T>): { ok: true; data: T } | { ok: false; code: ErrorCode; text: string } {
  return "data" in result ? { ok: true, data: result.data } : { ok: false, code: result.error.code, text: errorText(result.error.code) };
}
