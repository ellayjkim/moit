// 시연용 가상 행사·광고. 실제 행사와 구분해 '시연용'으로 표시한다(DEVELOPMENT_RULES 7장).
// 날짜는 오늘(KST) 기준 상대값이라 언제 열어도 같은 상황이 재현된다. 좌표는 시연용 근사값이다.
// Supabase 공개 행사 조회가 준비되면 source.ts에서 이 파일 대신 DB를 읽는다.
import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import { DAY_MS, toKstDate } from "@/lib/shared/event-state/kst";
import type { EligibilityEvent } from "@/lib/shared/eligibility/types";
import type { BrandAd, ParticipantEvent } from "./types";

/** 오늘 KST 날짜 + offset일의 'HH:mm' (KST) ISO 문자열 */
function makeAt(now: number) {
  return (dayOffset: number, time = "00:00") =>
    `${toKstDate(now + dayOffset * DAY_MS)}T${time}:00+09:00`;
}

const DEFAULTS: Omit<EligibilityEvent, "start_at" | "end_at" | "category" | "region_code" | "fee"> = {
  status: "active",
  end_schedule_type: "scheduled",
  eligibility: "public",
  eligible_university: null,
  age_policy: "unrestricted",
  alcohol_age_rule_applies: false,
  organizer_min_age: null,
  application_method: "advance",
  application_channel: "internal",
  application_start_at: null,
  application_deadline: null,
  application_deadline_is_date_only: false,
  application_open_confirmed: false,
  applications_manually_closed_at: null,
  capacity_limit: null,
  current_count: null,
  promotion: null,
};

export function buildMockEvents(now: number): ParticipantEvent[] {
  const at = makeAt(now);
  const base = {
    ...DEFAULTS,
    is_demo: true,
    application_url: null,
    official_url: null,
    updated_at: at(-2, "14:20"),
    ended_at: null,
  };

  return [
    ...buildPosterDemoEvents(at, base),
    {
      ...base,
      id: "demo-band-live",
      latitude: 37.5573,
      longitude: 126.9369,
      title: "대학 연합 밴드 공연",
      organizer_name: "연합 밴드 동아리",
      venue_name: "신촌 라이브홀",
      poster: { kind: "block", tone: "purple", kicker: "CAMPUS / LIVE", headline: "BAND\nLIVE\nNIGHT" },
      category: "performance",
      region_code: "sinchon",
      fee: 5000,
      start_at: at(5, "18:00"),
      end_at: at(5, "21:00"),
      application_start_at: at(-11),
      application_deadline: at(4, "23:59"),
      capacity_limit: 30,
      current_count: 18,
      promotion: { active: true, promoted_at: at(-3, "10:00"), active_until: at(3) },
    },
    {
      ...base,
      id: "demo-small-scenes",
      latitude: 37.5585,
      longitude: 126.9455,
      title: "우리들의 작은 전시",
      organizer_name: "미술 동아리 연합",
      venue_name: "이대 앞 갤러리",
      poster: { kind: "block", tone: "muted", kicker: "STUDENT ART", headline: "SMALL\nSCENES." },
      category: "exhibition",
      region_code: "idae",
      fee: 0,
      start_at: at(0, "11:00"),
      end_at: at(20, "19:00"),
      application_method: "walk_in",
      application_channel: "none",
    },
    {
      ...base,
      id: "demo-campus-jazz",
      latitude: 37.5612,
      longitude: 126.9468,
      title: "캠퍼스 재즈 나이트",
      organizer_name: "재즈 동아리",
      venue_name: "이대 소극장",
      poster: { kind: "block", tone: "charcoal", kicker: "JAZZ NIGHT", headline: "CAMPUS\nJAZZ" },
      category: "performance",
      region_code: "idae",
      fee: 10000,
      start_at: at(9, "19:30"),
      end_at: at(9, "21:30"),
      application_start_at: at(2, "10:00"),
      application_deadline: at(8),
      capacity_limit: 60,
      current_count: 0,
    },
    {
      ...base,
      id: "demo-engineering-hof",
      latitude: 37.5556,
      longitude: 126.9378,
      title: "공대 연합 일일호프",
      organizer_name: "공대 학생회 연합",
      venue_name: "신촌 ○○펍",
      poster: { kind: "block", tone: "lime", kicker: "ONE DAY HOF", headline: "CHEERS\nTONIGHT" },
      category: "day_hof",
      region_code: "sinchon",
      fee: 8000,
      start_at: at(4, "17:00"),
      end_at: at(4, "23:00"),
      age_policy: "restricted",
      alcohol_age_rule_applies: true,
      application_start_at: at(-5),
      application_deadline: at(4, "12:00"),
      capacity_limit: 120,
      current_count: 92,
    },
    {
      ...base,
      id: "demo-winter-festa",
      latitude: 37.5547,
      longitude: 126.9227,
      title: "학생 연합 축제 부스",
      organizer_name: "축제 기획단",
      venue_name: "홍대 걷고싶은거리",
      poster: { kind: "block", tone: "lavender", kicker: "STUDENT FESTA", headline: "WINTER\nFESTA" },
      category: "festival",
      region_code: "hongdae",
      fee: 0,
      start_at: at(12, "13:00"),
      end_at: at(12, "20:00"),
      eligibility: "unknown",
      application_method: "walk_in",
      application_channel: "none",
    },
    {
      ...base,
      id: "demo-yonsei-seminar",
      latitude: 37.5617,
      longitude: 126.9367,
      title: "연세 창업 동아리 데모데이",
      organizer_name: "연세대 창업 동아리",
      venue_name: "연세대 공학원",
      poster: { kind: "block", tone: "purple", kicker: "DEMO DAY", headline: "BUILD\nSHIP\nPITCH" },
      category: "festival",
      region_code: "sinchon",
      fee: 0,
      start_at: at(7, "14:00"),
      end_at: at(7, "18:00"),
      eligibility: "specific_university",
      eligible_university: "yonsei",
      application_start_at: at(-2),
      application_deadline: at(6),
      application_deadline_is_date_only: true,
      capacity_limit: 80,
      current_count: 41,
    },
    {
      ...base,
      id: "demo-flea-market",
      latitude: 37.5622,
      longitude: 126.9245,
      title: "대학생 겨울 플리마켓",
      organizer_name: "플리마켓 준비팀",
      venue_name: "연남동 공원길",
      poster: { kind: "block", tone: "muted", kicker: "FLEA MARKET", headline: "SELL\n& SWAP" },
      category: "flea_market",
      region_code: "yeonnam",
      fee: null,
      start_at: at(13, "12:00"),
      end_at: at(13, "18:00"),
      application_method: "walk_in",
      application_channel: "none",
    },
    {
      ...base,
      id: "demo-dance-crew",
      latitude: 37.5535,
      longitude: 126.9215,
      title: "연합 댄스 크루 정기공연",
      organizer_name: "연합 댄스 크루",
      venue_name: "홍대 ○○홀",
      poster: { kind: "block", tone: "charcoal", kicker: "DANCE CREW", headline: "MOVE\nTOGETHER" },
      category: "performance",
      region_code: "hongdae",
      fee: 7000,
      start_at: at(3, "19:00"),
      end_at: at(3, "21:00"),
      application_channel: "external",
      application_url: "https://example.com/moit-demo/apply",
      official_url: "https://example.com/moit-demo/dance-crew",
      application_start_at: at(-7),
      application_deadline: at(2, "23:59"),
    },
    {
      ...base,
      id: "demo-theater",
      latitude: null,
      longitude: null,
      title: "연극 동아리 겨울 공연",
      organizer_name: "연극 동아리",
      venue_name: "신촌 소극장 (장소 확인 중)",
      poster: { kind: "block", tone: "lavender", kicker: "THEATER", headline: "LAST\nSCENE" },
      category: "performance",
      region_code: null,
      fee: 3000,
      start_at: at(10, "19:00"),
      end_at: at(10, "21:00"),
      application_start_at: at(-1),
      application_deadline: at(9),
      capacity_limit: 50,
      current_count: 50,
    },
    {
      ...base,
      id: "demo-closed-pub",
      latitude: 37.5518,
      longitude: 126.9238,
      title: "경영대 연말 주점",
      organizer_name: "경영대 학생회",
      venue_name: "홍대 ○○주점",
      poster: { kind: "block", tone: "lime", kicker: "YEAR END", headline: "LAST\nCALL" },
      category: "pub",
      region_code: "hongdae",
      fee: 10000,
      start_at: at(6, "18:00"),
      end_at: at(6, "23:00"),
      application_start_at: at(-10),
      application_deadline: at(-1),
    },
  ];
}

/** 발표 모드(MOIT_PRESENTATION_MODE)에서는 'SAMPLE'·안내 문구가 없는 포스터와 중립적인 이름을 쓴다 */
function posterUrl(name: string): string {
  return isPresentationMode() ? `/demo/posters/${name}.svg` : `/demo/posters/sample-${name}.svg`;
}
function posterAlt(title: string): string {
  return isPresentationMode() ? `${title} 포스터` : `가상 시연용 포스터: ${title}`;
}
function campus(name: string): string {
  return isPresentationMode() ? name.replace("가상대학교", "○○대학교") : name;
}

/**
 * 포스터 이미지가 있는 가상 시연 행사 (포스터 비율·확인 필요·지난 행사 표시를 보여 주기 위한 샘플).
 * 포스터와 행사 정보는 모두 직접 만든 가상 데이터다. 실제 행사 원본 포스터는 공개 경로에 두지 않는다
 * (DATA_CONTRACT v1.0: 실제 포스터 원본은 비공개 Storage, 승인된 공개 권한 이미지만 제공).
 */
function buildPosterDemoEvents(
  at: ReturnType<typeof makeAt>,
  base: Omit<ParticipantEvent, "id" | "title" | "organizer_name" | "venue_name" | "poster" | "start_at" | "end_at" | "category" | "region_code" | "fee" | "latitude" | "longitude">,
): ParticipantEvent[] {
  const walkIn = { application_method: "walk_in", application_channel: "none" } as const;
  return [
    {
      ...base,
      ...walkIn,
      id: "demo-print-works",
      latitude: 37.5596,
      longitude: 126.9443,
      title: "프린트 워크스 — 판화 전공 졸업작품전",
      organizer_name: campus("가상대학교 판화 전공"),
      venue_name: "이대 앞 ○○갤러리",
      poster: { kind: "image", url: posterUrl("print-works"), alt: posterAlt("프린트 워크스 졸업작품전") },
      category: "exhibition",
      region_code: "idae",
      fee: 0,
      start_at: at(10, "10:00"),
      end_at: at(16, "19:00"),
      demo_note: "가상 시연용 포스터와 정보예요. 매일 10:00–19:00 운영하는 여러 날 전시예요.",
    },
    {
      ...base,
      ...walkIn,
      id: "demo-street-busking",
      latitude: 37.556,
      longitude: 126.9367,
      title: "골목 버스킹 데이",
      organizer_name: "연합 밴드 동아리",
      venue_name: "신촌 ○○광장",
      poster: { kind: "image", url: posterUrl("street-busking"), alt: posterAlt("골목 버스킹 데이") },
      category: "performance",
      region_code: "sinchon",
      fee: 0,
      // 지난 행사 예시(고정 날짜). 홈·지도·상세에서는 자동 제외되고, 캘린더·신청 내역의 지난 기록에 쓴다.
      start_at: "2026-09-02T19:00:00+09:00",
      end_at: "2026-09-02T21:00:00+09:00",
      // 주최자가 종료 처리한 행사 → '다녀왔어요'로 기록할 수 있다
      status: "ended",
      ended_at: "2026-09-02T21:10:00+09:00",
      demo_note: "가상 시연용 포스터와 정보예요(종료된 행사).",
    },
    {
      ...base,
      ...walkIn,
      id: "demo-art-festa",
      latitude: 37.5607,
      longitude: 126.9566,
      title: "캠퍼스 아트 페스타",
      organizer_name: campus("가상대학교 총학생회"),
      venue_name: campus("가상대학교 중앙 광장"),
      poster: { kind: "image", url: posterUrl("art-festa"), alt: posterAlt("캠퍼스 아트 페스타") },
      category: "festival",
      region_code: "seoul_other",
      fee: 0,
      // 일시·참여 대상이 없는 등록 정보가 '확인 필요'로 보이는 예시
      start_at: null,
      end_at: null,
      eligibility: "unknown",
      demo_note: "가상 시연용 포스터와 정보예요. 일시·참여 대상이 없는 행사가 '확인 필요'로 보이는 예시예요.",
    },
  ];
}

/** 취소된 행사 (목록·지도에서는 자동 제외, 캘린더·신청 내역에는 요약이 남는다) */
export function buildCanceledDemoEvent(now: number): ParticipantEvent {
  const at = makeAt(now);
  return {
    ...DEFAULTS,
    is_demo: true,
    application_url: null,
    official_url: null,
    updated_at: at(-1, "09:00"),
    ended_at: null,
    id: "demo-canceled-boardgame",
    title: "연말 보드게임 파티",
    organizer_name: "보드게임 동아리",
    venue_name: "신촌 ○○카페",
    poster: { kind: "block", tone: "muted", kicker: "BOARD GAME", headline: "YEAR\nEND\nPLAY" },
    category: "festival",
    region_code: "sinchon",
    latitude: 37.5566,
    longitude: 126.9372,
    fee: 5000,
    status: "canceled",
    start_at: at(11, "19:00"),
    end_at: at(11, "22:00"),
    application_start_at: at(-6),
    application_deadline: at(10),
    capacity_limit: 20,
    current_count: 12,
  };
}

export function buildMockAds(): BrandAd[] {
  return [
    {
      id: "demo-ad-1",
      kicker: "BRAND PARTNERSHIP",
      title: "새로운 대학생활의 발견",
      body: isPresentationMode() ? "대학생을 위한 제휴 혜택을 만나 보세요" : "제휴 브랜드 광고 자리예요 (시연용)",
      link_url: null,
      is_demo: true,
    },
  ];
}
