import { DAY_MS, kstDayStartMs, toMs } from "@/lib/shared/event-state/kst";
import type {
  EligibilityEvent,
  PreferenceMatch,
  PreferenceOutput,
  Preferences,
  ReasonCode,
} from "./types";

export type PreferenceEvent = Pick<
  EligibilityEvent,
  "start_at" | "end_at" | "end_schedule_type" | "fee" | "category" | "region_code"
> & {
  /** 검색 대상 문자열(제목·주최·장소). 컬럼명은 DATA_CONTRACT 확정 후 호출하는 쪽에서 맞춘다. */
  searchTexts?: ReadonlyArray<string | null | undefined>;
};

/**
 * 탐색 선호 일치 여부 (F1 4장).
 * 저장 조건과 직접 고른 조건에 각각 따로 호출한다. 설정하지 않은 조건은 검사하지 않는다.
 * reasons 순서: 날짜 → 예산 → 카테고리 → 지역 → 검색어
 */
export function matchesPreferences(event: PreferenceEvent, prefs: Preferences): PreferenceOutput {
  const parts: Array<{ match: PreferenceMatch; reason: ReasonCode | null }> = [
    checkDate(event, prefs),
    checkFee(event, prefs),
    checkCategory(event, prefs),
    checkRegion(event, prefs),
    checkQuery(event, prefs),
  ];

  const reasons = parts.flatMap((p) => (p.reason ? [p.reason] : []));
  let match: PreferenceMatch = "match";
  if (parts.some((p) => p.match === "mismatch")) match = "mismatch";
  else if (parts.some((p) => p.match === "unknown")) match = "unknown";
  return { match, reasons };
}

/** 저장 선호(profiles)를 Preferences로. 빈 배열·null은 조건 없음. 날짜는 저장하지 않는다. */
export function preferencesFromProfile(profile: {
  interests: string[] | null;
  preferred_regions: string[] | null;
  preferred_max_fee: number | null;
}): Preferences {
  return {
    categories: profile.interests ?? undefined,
    regions: profile.preferred_regions ?? undefined,
    maxFee: profile.preferred_max_fee,
  };
}

const MATCH = { match: "match", reason: null } as const;

function checkDate(event: PreferenceEvent, prefs: Preferences) {
  if (!prefs.dateFrom && !prefs.dateTo) return MATCH;

  // 범위 = KST [dateFrom 00:00, dateTo 다음 날 00:00)
  const from = kstDayStartMs(prefs.dateFrom) ?? -Infinity;
  const toStart = kstDayStartMs(prefs.dateTo);
  const to = toStart === null ? Infinity : toStart + DAY_MS;

  const start = toMs(event.start_at);
  if (start === null) return { match: "unknown", reason: "TIME_UNKNOWN" } as const;

  const end = toMs(event.end_at);
  if (event.end_schedule_type === "scheduled" && end !== null && end > start) {
    return start < to && end > from ? MATCH : ({ match: "mismatch", reason: "DATE_MISMATCH" } as const);
  }

  // undecided·ongoing (또는 종료가 잘못된 scheduled): 시작 시각만으로 본다
  if (to <= start) return { match: "mismatch", reason: "DATE_MISMATCH" } as const;
  if (start >= from) return MATCH;
  return { match: "unknown", reason: "END_TIME_UNCONFIRMED" } as const;
}

function checkFee(event: PreferenceEvent, prefs: Preferences) {
  if (prefs.maxFee === undefined || prefs.maxFee === null) return MATCH;
  // 모름은 무료가 아니다
  if (event.fee === null) return { match: "unknown", reason: "FEE_UNKNOWN" } as const;
  return event.fee <= prefs.maxFee
    ? MATCH
    : ({ match: "mismatch", reason: "OVER_BUDGET" } as const);
}

function checkCategory(event: PreferenceEvent, prefs: Preferences) {
  if (!prefs.categories || prefs.categories.length === 0) return MATCH;
  return prefs.categories.includes(event.category)
    ? MATCH
    : ({ match: "mismatch", reason: "CATEGORY_MISMATCH" } as const);
}

function checkRegion(event: PreferenceEvent, prefs: Preferences) {
  if (!prefs.regions || prefs.regions.length === 0) return MATCH;
  if (!event.region_code) return { match: "unknown", reason: "REGION_UNKNOWN" } as const;
  return prefs.regions.includes(event.region_code)
    ? MATCH
    : ({ match: "mismatch", reason: "REGION_MISMATCH" } as const);
}

function checkQuery(event: PreferenceEvent, prefs: Preferences) {
  const query = normalizeSearch(prefs.query ?? "");
  if (query === "") return MATCH;
  const hit = (event.searchTexts ?? []).some((text) => normalizeSearch(text ?? "").includes(query));
  return hit ? MATCH : ({ match: "mismatch", reason: "QUERY_MISMATCH" } as const);
}

/** 공백 무시, 대소문자 무시 */
export function normalizeSearch(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}
