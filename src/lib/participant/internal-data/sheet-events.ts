// 팀 수집 시트의 실제 행사 → 개인 사용자 화면 행사 (내부 확인용).
// - 서버 설정 MOIT_INTERNAL_DATA=true인 배포(로그인 보호된 미리보기)에서만 쓴다(팀 합의 2026-12-02).
// - 시트에 없는 정보(시작 시각·참여 대상·연령·신청 방법)는 추측하지 않고 확인 필요로 둔다.
// - 포스터는 public/이 아닌 posters/ 폴더에 있고, /api/participant/internal-posters로만 내보낸다.
// 원문 갱신: node src/lib/participant/internal-data/import-sheet.mjs
import { isProductionDeployment } from "@/lib/participant/demo/demo-mode";
import { DAY_MS, parseDate } from "@/lib/shared/event-state/kst";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import sheet from "./sheet-events.json";
import venues from "./venue-places.json";

export interface SheetRow {
  id: string;
  row: number;
  title: string;
  category: string;
  organizer: string;
  schedule: string;
  venue: string;
  fee: string;
  source_url: string | null;
  poster_file: string | null;
}

interface VenuePlace {
  address: string | null;
  place: string | null;
  lat?: number;
  lng?: number;
}

/** 시트 '장소' 문구 → 지도 좌표 (venue-places.json, 주소 확인된 곳만). 모르면 null → 지도에서 빠진다 */
export function venueCoordinates(venue: string): { latitude: number; longitude: number } | null {
  const p = (venues.places as Record<string, VenuePlace>)[venue.trim()];
  return p && typeof p.lat === "number" && typeof p.lng === "number" ? { latitude: p.lat, longitude: p.lng } : null;
}

/** 서버 설정: 내부 확인용 실제 행사 데이터·포스터 사용 여부 (NEXT_PUBLIC 금지). Vercel Production에서는 강제로 끈다. */
export function isInternalData(env: Record<string, string | undefined> = process.env): boolean {
  return env.MOIT_INTERNAL_DATA === "true" && !isProductionDeployment(env);
}

/** 내부 포스터 경로. 링크 공유 미리보기(OG)·공유 캐시에 쓰지 않는다 */
export const INTERNAL_POSTER_PATH = "/api/participant/internal-posters/";

const CATEGORY: Record<string, string> = {
  일일호프: "day_hof",
  주점: "pub",
  축제: "festival",
  공연: "performance",
  전시: "exhibition",
  플리마켓: "flea_market",
};

/** 장소 문구 → 지역 코드 (STANDARD_CODES 2-2 생활권). 모르면 null(확인 필요) */
const REGION_KEYWORDS: ReadonlyArray<[RegExp, string]> = [
  [/연남/, "yeonnam"],
  [/망원/, "mangwon"],
  [/합정/, "hapjeong"],
  [/상수/, "sangsu"],
  [/홍대|홍익/, "hongdae"],
  [/이대|이화/, "idae"],
  [/신촌/, "sinchon"],
  [/북아현|추계예술/, "seoul_other"],
];

export function parseSheetCategory(raw: string): string {
  return CATEGORY[raw.trim()] ?? "other";
}

export function parseSheetRegion(venue: string): string | null {
  return REGION_KEYWORDS.find(([re]) => re.test(venue))?.[1] ?? null;
}

/** '5000', '5,000원' → 5000, '무료' → 0, 빈칸·'정보 X' 등 → null(모름은 무료가 아님) */
export function parseSheetFee(raw: string): number | null {
  const t = raw.trim();
  if (t === "무료") return 0;
  const digits = t.replace(/[,원\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** '2026.12.04' 또는 '2026.12.07 ~ 2026.12.12' → KST 날짜 범위. 시각은 시트에 없다. */
export function parseSheetSchedule(raw: string): { from: string; to: string } | null {
  const dates = [...raw.matchAll(/(\d{4})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})/g)].map(
    (m) => `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`,
  );
  if (dates.length === 0 || !parseDate(dates[0])) return null;
  const to = dates[1] && parseDate(dates[1]) && dates[1] >= dates[0] ? dates[1] : dates[0];
  return { from: dates[0], to };
}

const INTERNAL_NOTE = "팀 내부 확인용 실제 행사 정보예요. 시간·참여 대상·신청 방법은 시트에 없어 확인이 필요해요(출처 링크 참고).";

export function sheetRowToEvent(row: SheetRow): ParticipantEvent {
  const range = parseSheetSchedule(row.schedule);
  const start = range ? `${range.from}T00:00:00+09:00` : null;
  const end = range ? new Date(Date.parse(`${range.to}T00:00:00+09:00`) + DAY_MS).toISOString() : null;
  const coords = venueCoordinates(row.venue);
  const source = row.source_url && /^https?:\/\//.test(row.source_url) ? row.source_url : null;
  return {
    id: row.id,
    title: row.title,
    organizer_name: row.organizer || null,
    venue_name: row.venue || null,
    poster: row.poster_file
      ? { kind: "image", url: `${INTERNAL_POSTER_PATH}${row.poster_file}`, alt: `${row.title} 포스터` }
      : { kind: "block", tone: "muted", kicker: "MOIT", headline: row.title.slice(0, 12) },
    application_url: null,
    official_url: source,
    updated_at: null,
    ended_at: null,
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
    status: "active",
    start_at: start,
    end_at: end,
    end_schedule_type: "scheduled",
    time_unknown: true,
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
    fee: parseSheetFee(row.fee),
    category: parseSheetCategory(row.category),
    region_code: parseSheetRegion(row.venue),
    promotion: null,
    is_demo: false,
    is_internal: true,
    demo_note: INTERNAL_NOTE,
  };
}

/** 내부 확인용 실제 행사 (MOIT_INTERNAL_DATA=true일 때만 호출) */
export function buildSheetEvents(): ParticipantEvent[] {
  return (sheet.events as SheetRow[]).map(sheetRowToEvent);
}
