import { describe, expect, it } from "vitest";
import { matchesPreferences, preferencesFromProfile, type PreferenceEvent } from "./preferences";
import { kst } from "./test-fixtures";
import type { PreferenceMatch, Preferences, ReasonCode } from "./types";

const base: PreferenceEvent = {
  start_at: kst("2026-12-06 18:00"),
  end_at: kst("2026-12-06 21:00"),
  end_schedule_type: "scheduled",
  fee: 5000,
  category: "performance",
  region_code: "sinchon",
  searchTexts: [],
};

const day = (d: string): Preferences => ({ dateFrom: d, dateTo: d });

interface Case {
  id: string;
  note: string;
  event: Partial<PreferenceEvent>;
  prefs: Preferences;
  match: PreferenceMatch;
  reasons: ReasonCode[];
}

// 7-2 matchesPreferences
const cases: Case[] = [
  { id: "P01", note: "같은 날", event: {}, prefs: day("2026-12-06"), match: "match", reasons: [] },
  { id: "P02", note: "다른 날", event: {}, prefs: { dateFrom: "2026-12-07", dateTo: "2026-12-10" }, match: "mismatch", reasons: ["DATE_MISMATCH"] },
  { id: "P03", note: "자정을 넘는 행사, 앞날", event: { start_at: kst("2026-12-05 23:00"), end_at: kst("2026-12-06 01:00") }, prefs: day("2026-12-05"), match: "match", reasons: [] },
  { id: "P04", note: "끝 = 범위 시작", event: { start_at: kst("2026-12-05 22:00"), end_at: kst("2026-12-06 00:00") }, prefs: day("2026-12-06"), match: "mismatch", reasons: ["DATE_MISMATCH"] },
  { id: "P05", note: "23:59 시작", event: { start_at: kst("2026-12-06 23:59"), end_at: kst("2026-12-07 02:00") }, prefs: day("2026-12-06"), match: "match", reasons: [] },
  { id: "P06", note: "전시 기간 안", event: { start_at: kst("2026-12-01 10:00"), end_at: kst("2026-12-07 20:00") }, prefs: day("2026-12-03"), match: "match", reasons: [] },
  { id: "P07", note: "시작 없음", event: { start_at: null, end_at: null }, prefs: day("2026-12-06"), match: "unknown", reasons: ["TIME_UNKNOWN"] },
  { id: "P08", note: "예산 안", event: { fee: 5000 }, prefs: { maxFee: 10000 }, match: "match", reasons: [] },
  { id: "P09", note: "예산 = 참가비", event: { fee: 10000 }, prefs: { maxFee: 10000 }, match: "match", reasons: [] },
  { id: "P10", note: "예산 초과", event: { fee: 20000 }, prefs: { maxFee: 10000 }, match: "mismatch", reasons: ["OVER_BUDGET"] },
  { id: "P11", note: "무료만 + 무료", event: { fee: 0 }, prefs: { maxFee: 0 }, match: "match", reasons: [] },
  { id: "P12", note: "참가비 없음", event: { fee: null }, prefs: { maxFee: 10000 }, match: "unknown", reasons: ["FEE_UNKNOWN"] },
  { id: "P13", note: "예산 설정 안 함", event: { fee: null }, prefs: {}, match: "match", reasons: [] },
  { id: "P14", note: "카테고리 불일치", event: { category: "festival" }, prefs: { categories: ["performance", "exhibition"] }, match: "mismatch", reasons: ["CATEGORY_MISMATCH"] },
  { id: "P15", note: "카테고리 설정 안 함", event: { category: "festival" }, prefs: {}, match: "match", reasons: [] },
  { id: "P16", note: "시작 없음 + 예산 초과", event: { start_at: null, end_at: null, fee: 20000 }, prefs: { ...day("2026-12-06"), maxFee: 10000 }, match: "mismatch", reasons: ["TIME_UNKNOWN", "OVER_BUDGET"] },
  { id: "P17", note: "ongoing, 이미 시작", event: { end_schedule_type: "ongoing", start_at: kst("2026-11-20 10:00"), end_at: null }, prefs: day("2026-12-06"), match: "unknown", reasons: ["END_TIME_UNCONFIRMED"] },
  { id: "P18", note: "ongoing, 범위가 시작 전에 끝남", event: { end_schedule_type: "ongoing", start_at: kst("2026-12-10 10:00"), end_at: null }, prefs: { dateFrom: "2026-12-06", dateTo: "2026-12-07" }, match: "mismatch", reasons: ["DATE_MISMATCH"] },
  { id: "P19", note: "ongoing, 시작일 포함", event: { end_schedule_type: "ongoing", start_at: kst("2026-12-06 19:00"), end_at: null }, prefs: day("2026-12-06"), match: "match", reasons: [] },
  { id: "P20", note: "undecided, 시작일 포함", event: { end_schedule_type: "undecided", start_at: kst("2026-12-06 18:00"), end_at: null }, prefs: day("2026-12-06"), match: "match", reasons: [] },
  { id: "P21", note: "지역 불일치", event: { region_code: "hongdae" }, prefs: { regions: ["sinchon"] }, match: "mismatch", reasons: ["REGION_MISMATCH"] },
  { id: "P22", note: "지역 코드 없음", event: { region_code: null }, prefs: { regions: ["sinchon"] }, match: "unknown", reasons: ["REGION_UNKNOWN"] },
  { id: "P23", note: "무료만 + 참가비 없음", event: { fee: null }, prefs: { maxFee: 0 }, match: "unknown", reasons: ["FEE_UNKNOWN"] },
  { id: "P24", note: "검색어 공백 무시", event: { searchTexts: ["연세 공연동아리 정기공연"] }, prefs: { query: "공연 동아리" }, match: "match", reasons: [] },
];

describe("matchesPreferences", () => {
  it.each(cases)("$id $note", (c) => {
    const out = matchesPreferences({ ...base, ...c.event }, c.prefs);
    expect(out.match).toBe(c.match);
    expect(out.reasons).toEqual(c.reasons);
  });

  it("검색어 대소문자 무시, 주최·장소도 검색", () => {
    const ev = { ...base, searchTexts: ["Band Live", "연합 밴드 동아리", null, "신촌 라이브홀"] };
    expect(matchesPreferences(ev, { query: "band live" }).match).toBe("match");
    expect(matchesPreferences(ev, { query: "라이브홀" }).match).toBe("match");
    expect(matchesPreferences(ev, { query: "재즈" })).toEqual({ match: "mismatch", reasons: ["QUERY_MISMATCH"] });
  });

  it("빈 배열과 null은 조건 없음 (저장 선호)", () => {
    const prefs = preferencesFromProfile({ interests: [], preferred_regions: null, preferred_max_fee: null });
    expect(matchesPreferences({ ...base, region_code: null, fee: null }, prefs).match).toBe("match");
  });

  it("저장 선호 preferred_max_fee = 0은 무료만", () => {
    const prefs = preferencesFromProfile({ interests: null, preferred_regions: null, preferred_max_fee: 0 });
    expect(matchesPreferences({ ...base, fee: 5000 }, prefs).match).toBe("mismatch");
  });
});
