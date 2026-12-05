// 팀 수집 시트의 실제 행사 → 개인 사용자 화면 행사 (내부 확인용).
// - 서버 설정 MOIT_INTERNAL_DATA=true인 배포(로그인 보호된 미리보기)에서만 쓴다(팀 합의 2026-12-02).
// - 시트의 '구분' 열: 실제·내부 조사 / 실제·참고 후보 → 내부 확인용(보호된 미리보기에서만),
//   가상·demo → 시연용 가상 행사(다른 시연 행사처럼 항상 표시, '시연용' 표시).
// - 참여 대상·참여 방식·시각은 명확한 문구만 규칙으로 읽고, 나머지는 추측하지 않고 확인 필요로 둔다.
// - 실제 행(원문)과 포스터 원본은 private/ 폴더(.gitignore)에만 두고 저장소·배포 산출물에 넣지 않는다(#24).
//   서버가 요청 때 private/에서 읽고, 파일이 없으면(배포 환경) 실제 행은 빈 목록이다.
//   포스터는 /api/participant/internal-posters로만 내보낸다.
// - 가상 행(시연용)만 sheet-demo-events.json으로 저장소에 둔다.
// 원문 갱신: MOIT_SHEET_ID=<시트 ID> node src/lib/participant/internal-data/import-sheet.mjs
import { readFileSync } from "node:fs";
import path from "node:path";
import { isVerifiedNonProduction } from "@/lib/participant/demo/demo-mode";
import { DAY_MS, parseDate } from "@/lib/shared/event-state/kst";
import type { ApplicationChannel, ApplicationMethod, EligibilityScope } from "@/lib/shared/eligibility/types";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import demoSheet from "./sheet-demo-events.json";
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
  /** 참여 대상 원문 (예: '누구나', '02~07년생 대학생', '법정 주류 허용 연령 충족자') */
  target?: string;
  /** 참여 방식 원문 (예: '자유 참여', '사전 신청 및 현장 예매', '모잇 사전 신청') */
  method?: string;
  /** 구분 원문 (실제·내부 조사 / 실제·참고 후보 / 가상·demo) */
  scope?: string;
}

export type SheetScope = "research" | "reference" | "demo";

/** 구분 열. 비어 있으면(초기 조사 행) 실제·내부 조사로 본다 */
export function parseSheetScope(raw: string | undefined): SheetScope {
  const t = (raw ?? "").trim();
  if (t.startsWith("가상")) return "demo";
  if (t.includes("참고")) return "reference";
  return "research";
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

/** 서버 설정: 내부 확인용 실제 행사 데이터·포스터 사용 여부 (NEXT_PUBLIC 금지). 확인된 비운영 환경에서만 켜진다. */
export function isInternalData(env: Record<string, string | undefined> = process.env): boolean {
  return env.MOIT_INTERNAL_DATA === "true" && isVerifiedNonProduction(env);
}

/** 내부 포스터 경로. 링크 공유 미리보기(OG)·공유 캐시에 쓰지 않는다 */
export const INTERNAL_POSTER_PATH = "/api/participant/internal-posters/";

const CATEGORY: Record<string, string> = {
  일일호프: "day_hof",
  주점: "pub",
  "대학 주점": "pub",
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
  [/서강/, "sinchon"],
  [/경의선숲길/, "yeonnam"],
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

/**
 * '2026.12.04', '2026.12.07 ~ 2026.12.12', '2026.12.06 19:00', '2026.12.11 18:00 ~ 23:00' → KST 날짜 범위와 시각.
 * 시각이 없으면 fromTime·toTime은 null.
 */
export function parseSheetSchedule(
  raw: string,
): { from: string; to: string; fromTime: string | null; toTime: string | null } | null {
  const dates = [...raw.matchAll(/(\d{4})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})/g)].map(
    (m) => `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`,
  );
  if (dates.length === 0 || !parseDate(dates[0])) return null;
  const to = dates[1] && parseDate(dates[1]) && dates[1] >= dates[0] ? dates[1] : dates[0];
  const times = [...raw.matchAll(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?=\s|$)/g)].map((m) => `${m[1].padStart(2, "0")}:${m[2]}`);
  const fromTime = times[0] ?? null;
  const toTime = fromTime && times[1] && (to > dates[0] || times[1] > fromTime) ? times[1] : null;
  return { from: dates[0], to, fromTime, toTime };
}

export interface SheetTarget {
  eligibility: EligibilityScope;
  age_policy: ParticipantEvent["age_policy"];
  alcohol_age_rule_applies: boolean;
}

/**
 * 참여 대상 문구 → 판정 조건. 명확한 문구만 읽고 나머지는 확인 필요.
 * 일일호프·주점은 주류 행사라 법정 연령 기준을 적용한다(문구에 출생연도 범위만 있어도).
 * 특정 학교 재학생('소속 대학')은 학교를 알 수 없어 확인 필요로 둔다.
 */
export function parseSheetTarget(raw: string | undefined, category: string): SheetTarget {
  const t = (raw ?? "").trim();
  const alcohol = /주류/.test(t) || category === "day_hof" || category === "pub";
  const age: SheetTarget["age_policy"] = alcohol ? "restricted" : /연령.*확인/.test(t) ? "unknown" : t ? "unrestricted" : "unknown";
  let eligibility: EligibilityScope = "unknown";
  if (/소속 대학|확인 필요/.test(t) || !t) eligibility = "unknown";
  else if (/대학생/.test(t)) eligibility = "students_only";
  else if (/누구나|일반 관람|충족자$/.test(t)) eligibility = "public";
  return { eligibility, age_policy: alcohol ? "restricted" : age, alcohol_age_rule_applies: alcohol };
}

/** 참여 방식 문구 → 신청 방법·경로. '모잇 사전 신청'만 서비스 안 신청 */
export function parseSheetMethod(raw: string | undefined): { method: ApplicationMethod; channel: ApplicationChannel } {
  const t = (raw ?? "").trim();
  if (/자유 (참여|관람)/.test(t)) return { method: "walk_in", channel: "none" };
  if (/모잇/.test(t)) return { method: "advance", channel: "internal" };
  if (/사전 (신청|예매)/.test(t)) return { method: "advance", channel: "external" };
  return { method: "unknown", channel: "unknown" };
}

const INTERNAL_NOTE = "팀 내부 확인용 실제 행사 정보예요. 신청 기간·정원 등은 시트에 없어 확인이 필요해요(출처 링크 참고).";
const DEMO_NOTE = "시연용 가상 행사예요. 실제로 열리지 않아요.";
const KST_DAY_END = (date: string) => new Date(Date.parse(`${date}T00:00:00+09:00`) + DAY_MS).toISOString();

export function sheetRowToEvent(row: SheetRow): ParticipantEvent {
  const scope = parseSheetScope(row.scope);
  const demo = scope === "demo";
  const category = parseSheetCategory(row.category);
  const range = parseSheetSchedule(row.schedule);
  const timed = range?.fromTime != null;
  const start = range ? `${range.from}T${range.fromTime ?? "00:00"}:00+09:00` : null;
  // 끝 시각이 있으면 그 시각, 없으면 마지막 날 끝(24:00)까지
  const end = range ? (range.toTime ? `${range.to}T${range.toTime}:00+09:00` : KST_DAY_END(range.to)) : null;
  const coords = venueCoordinates(row.venue);
  const source = row.source_url && /^https?:\/\//.test(row.source_url) ? row.source_url : null;
  const target = parseSheetTarget(row.target, category);
  const { method, channel } = parseSheetMethod(row.method);
  // 가상 행사의 서비스 안 신청은 시연용으로 시작 전까지 접수 중으로 둔다(실제 행사는 추측하지 않는다)
  const demoOpen = demo && channel === "internal";
  return {
    id: row.id,
    title: row.title,
    organizer_name: row.organizer || null,
    venue_name: row.venue || null,
    poster:
      row.poster_file && !demo
        ? { kind: "image", url: `${INTERNAL_POSTER_PATH}${row.poster_file}`, alt: `${row.title} 포스터` }
        : { kind: "block", tone: demo ? DEMO_TONES[row.row % DEMO_TONES.length] : "muted", kicker: demo ? KICKER[category] ?? "MOIT" : "MOIT", headline: row.title.slice(0, 12) },
    application_url: channel === "external" ? source : null,
    official_url: source,
    updated_at: null,
    ended_at: null,
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
    status: "active",
    start_at: start,
    end_at: end,
    end_schedule_type: "scheduled",
    time_unknown: !timed,
    eligibility: target.eligibility,
    eligible_university: null,
    age_policy: target.age_policy,
    alcohol_age_rule_applies: target.alcohol_age_rule_applies,
    organizer_min_age: null,
    application_method: method,
    application_channel: channel,
    application_start_at: null,
    application_deadline: demoOpen ? start : null,
    application_deadline_is_date_only: false,
    application_open_confirmed: demoOpen,
    applications_manually_closed_at: null,
    capacity_limit: null,
    current_count: null,
    fee: parseSheetFee(row.fee),
    category,
    region_code: parseSheetRegion(row.venue),
    promotion: null,
    is_demo: demo,
    is_internal: !demo,
    demo_note: demo ? DEMO_NOTE : INTERNAL_NOTE,
  };
}

const DEMO_TONES = ["lime", "lavender", "purple", "charcoal"] as const;
const KICKER: Record<string, string> = {
  day_hof: "ONE DAY HOF",
  pub: "CAMPUS PUB",
  festival: "FESTIVAL",
  performance: "LIVE",
  exhibition: "EXHIBITION",
  flea_market: "FLEA MARKET",
};

/** 저장소 밖(.gitignore) 비공개 폴더. 배포 산출물에 넣지 않는다(next.config.ts에 추적 등록 금지) */
export const PRIVATE_DIR = path.join(process.cwd(), "src", "lib", "participant", "internal-data", "private");

/** 비공개 폴더의 실제 행 원문. 파일이 없거나 깨졌으면 빈 목록 */
export function readPrivateSheetRows(dir: string = PRIVATE_DIR): SheetRow[] {
  try {
    const data = JSON.parse(readFileSync(path.join(dir, "sheet-events.json"), "utf8")) as { events?: SheetRow[] };
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return [];
  }
}

/** 내부 확인용 실제 행사 (isInternalData()일 때만 호출). 가상 행이 섞여 있어도 빼낸다 */
export function buildSheetEvents(rows: SheetRow[] = readPrivateSheetRows()): ParticipantEvent[] {
  return rows.filter((r) => parseSheetScope(r.scope) !== "demo").map(sheetRowToEvent);
}

/** 시트의 시연용 가상 행사 (다른 시연 행사처럼 항상 표시) */
export function buildSheetDemoEvents(): ParticipantEvent[] {
  return (demoSheet.events as SheetRow[]).filter((r) => parseSheetScope(r.scope) === "demo").map(sheetRowToEvent);
}
