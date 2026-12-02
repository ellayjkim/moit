import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "./evaluate";
import { event, kst, NOW, uBorn, VIEWERS } from "./test-fixtures";
import type {
  AgeCheck,
  ApplicationState,
  EligibilityEvent,
  EligibilityResult,
  ReasonCode,
  Viewer,
} from "./types";

interface Case {
  id: string;
  note: string;
  event: Partial<EligibilityEvent>;
  viewer: Viewer | null;
  result: EligibilityResult;
  reasons: ReasonCode[];
  application?: ApplicationState | null;
  age_check?: AgeCheck;
  hidden?: boolean;
}

const { ANON, V_YONSEI, V_NOCODE, S, N, U, U_NB, V_YONSEI_N } = VIEWERS;
const restrictedAlcohol = { age_policy: "restricted", alcohol_age_rule_applies: true } as const;
const restrictedMin = (age: number) => ({ age_policy: "restricted", organizer_min_age: age }) as const;
const onsite = "onsite_id_required" as const;

// 7-1 참여 대상
const audience: Case[] = [
  { id: "E01", note: "기본", event: {}, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E02", note: "대학생만 + 인증", event: { eligibility: "students_only" }, viewer: V_YONSEI, result: "eligible", reasons: [], application: "open" },
  { id: "E03", note: "대학생만 + 자기 신고", event: { eligibility: "students_only" }, viewer: S, result: "needs_verification", reasons: ["VERIFICATION_REQUIRED"], application: "open" },
  { id: "E04", note: "대학생만 + 비대학생", event: { eligibility: "students_only" }, viewer: N, result: "ineligible", reasons: ["STUDENT_REQUIRED"], application: "open" },
  { id: "E05", note: "대학생만 + 비로그인", event: { eligibility: "students_only" }, viewer: ANON, result: "needs_verification", reasons: ["VERIFICATION_REQUIRED"], application: "open" },
  { id: "E06", note: "인증값이 자기 신고보다 우선", event: { eligibility: "students_only" }, viewer: V_YONSEI_N, result: "eligible", reasons: [], application: "open" },
  { id: "E07", note: "특정 학교 일치", event: { eligibility: "specific_university", eligible_university: "yonsei" }, viewer: V_YONSEI, result: "eligible", reasons: [], application: "open" },
  { id: "E08", note: "특정 학교 불일치", event: { eligibility: "specific_university", eligible_university: "sogang" }, viewer: V_YONSEI, result: "ineligible", reasons: ["SCHOOL_MISMATCH"], application: "open" },
  { id: "E09", note: "특정 학교 + 자기 신고", event: { eligibility: "specific_university", eligible_university: "yonsei" }, viewer: S, result: "needs_verification", reasons: ["VERIFICATION_REQUIRED"], application: "open" },
  { id: "E10", note: "특정 학교 + 비대학생", event: { eligibility: "specific_university", eligible_university: "yonsei" }, viewer: N, result: "ineligible", reasons: ["STUDENT_REQUIRED"], application: "open" },
  { id: "E11", note: "특정 학교 코드 없음", event: { eligibility: "specific_university", eligible_university: null }, viewer: V_YONSEI, result: "unknown", reasons: ["ELIGIBILITY_UNKNOWN"], application: "open" },
  { id: "E12", note: "참여 대상 unknown", event: { eligibility: "unknown" }, viewer: V_YONSEI, result: "unknown", reasons: ["ELIGIBILITY_UNKNOWN"], application: "open" },
  { id: "E41", note: "인증 + 검증 대학 코드 없음", event: { eligibility: "specific_university", eligible_university: "yonsei" }, viewer: V_NOCODE, result: "unknown", reasons: ["UNIVERSITY_UNCONFIRMED"], application: "open" },
];

// 7-1 연령 (기준일 12.06)
const age: Case[] = [
  { id: "E13", note: "주류 충족", event: restrictedAlcohol, viewer: U, result: "eligible", reasons: [], age_check: onsite },
  { id: "E13a", note: "주류 미충족 2026-2008=18", event: restrictedAlcohol, viewer: uBorn("2008-01-01"), result: "ineligible", reasons: ["ALCOHOL_AGE_MISMATCH"], hidden: true },
  { id: "E13b", note: "주류 충족 2026-2007=19", event: restrictedAlcohol, viewer: uBorn("2007-12-31"), result: "eligible", reasons: [], age_check: onsite },
  { id: "E13c", note: "최소 만 19 미충족, hidden 아님", event: restrictedMin(19), viewer: uBorn("2007-12-31"), result: "ineligible", reasons: ["AGE_MISMATCH"] },
  { id: "E13d", note: "생일 당일 만 19", event: restrictedMin(19), viewer: uBorn("2007-12-06"), result: "eligible", reasons: [], age_check: onsite },
  { id: "E13e", note: "생일 전날", event: restrictedMin(19), viewer: uBorn("2007-12-07"), result: "ineligible", reasons: ["AGE_MISMATCH"] },
  { id: "E13f", note: "생년월일 없음", event: restrictedAlcohol, viewer: U_NB, result: "unknown", reasons: ["BIRTH_DATE_REQUIRED"] },
  { id: "E13g", note: "비로그인", event: restrictedAlcohol, viewer: ANON, result: "unknown", reasons: ["BIRTH_DATE_REQUIRED"] },
  { id: "E13h", note: "restricted인데 기준 없음", event: { age_policy: "restricted" }, viewer: U, result: "unknown", reasons: ["AGE_UNCONFIRMED"] },
  { id: "E13i", note: "주류 충족 + 만 19 < 20", event: { ...restrictedAlcohol, organizer_min_age: 20 }, viewer: uBorn("2006-12-10"), result: "ineligible", reasons: ["AGE_MISMATCH"] },
  { id: "E13j", note: "둘 다 미충족", event: { ...restrictedAlcohol, organizer_min_age: 20 }, viewer: uBorn("2008-01-01"), result: "ineligible", reasons: ["ALCOHOL_AGE_MISMATCH", "AGE_MISMATCH"], hidden: true },
  { id: "E13k", note: "ongoing, 기준일 = 오늘", event: { ...restrictedMin(19), end_schedule_type: "ongoing", start_at: kst("2026-11-01 10:00"), end_at: null }, viewer: uBorn("2007-12-01"), result: "eligible", reasons: [], age_check: onsite },
  { id: "E14", note: "연령 unknown", event: { age_policy: "unknown" }, viewer: U, result: "unknown", reasons: ["AGE_UNCONFIRMED"] },
];

// 7-1 시간·종료 일정
const timing: Case[] = [
  { id: "E15", note: "종료 = now", event: { start_at: kst("2026-11-30 18:00"), end_at: kst("2026-12-01 12:00") }, viewer: U, result: "ineligible", reasons: ["EVENT_ENDED"], application: null },
  { id: "E16", note: "현장 방문, 진행 중", event: { application_method: "walk_in", start_at: kst("2026-12-01 10:00"), end_at: kst("2026-12-01 13:00") }, viewer: U, result: "eligible", reasons: [], application: "not_required" },
  { id: "E17", note: "undecided, 시작 전", event: { end_schedule_type: "undecided", end_at: null }, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E17b", note: "scheduled인데 종료 없음", event: { end_at: null }, viewer: U, result: "unknown", reasons: ["TIME_UNKNOWN"], application: "open" },
  { id: "E18", note: "undecided, 이미 시작", event: { application_method: "walk_in", end_schedule_type: "undecided", start_at: kst("2026-12-01 11:00"), end_at: null }, viewer: U, result: "unknown", reasons: ["END_TIME_UNCONFIRMED"], application: "not_required" },
  { id: "E18b", note: "ongoing", event: { application_method: "walk_in", end_schedule_type: "ongoing", start_at: kst("2026-11-20 10:00"), end_at: null }, viewer: U, result: "eligible", reasons: [], application: "not_required" },
  { id: "E19", note: "시작·종료 없음", event: { start_at: null, end_at: null }, viewer: U, result: "unknown", reasons: ["TIME_UNKNOWN"], application: "open" },
  { id: "E28", note: "취소", event: { status: "canceled" }, viewer: U, result: "ineligible", reasons: ["EVENT_CANCELED"], application: null },
];

// 7-1 신청 방식·기간·정원
const application: Case[] = [
  { id: "E20", note: "마감 = now", event: { application_deadline: kst("2026-12-01 12:00") }, viewer: U, result: "ineligible", reasons: ["APPLICATION_CLOSED"], application: "deadline_passed" },
  { id: "E21", note: "마감 1분 전", event: { application_deadline: kst("2026-12-01 12:01") }, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E22", note: "신청 시작 전", event: { application_start_at: kst("2026-12-02 00:00") }, viewer: U, result: "eligible", reasons: [], application: "not_open_yet" },
  { id: "E23", note: "시작·마감 모두 없음", event: { application_start_at: null, application_deadline: null }, viewer: U, result: "unknown", reasons: ["APPLICATION_PERIOD_UNKNOWN"], application: "unknown" },
  { id: "E24", note: "마감만 + 접수 중 확인", event: { application_start_at: null, application_open_confirmed: true }, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E24a", note: "마감만 + 확인 없음", event: { application_start_at: null, application_open_confirmed: false }, viewer: U, result: "unknown", reasons: ["APPLICATION_PERIOD_UNKNOWN"], application: "unknown" },
  { id: "E24b", note: "시작만", event: { application_start_at: kst("2026-11-25 00:00"), application_deadline: null }, viewer: U, result: "unknown", reasons: ["APPLICATION_PERIOD_UNKNOWN"], application: "unknown" },
  { id: "E24c", note: "시작 = 마감", event: { application_start_at: kst("2026-12-06 00:00"), application_deadline: kst("2026-12-06 00:00") }, viewer: U, result: "unknown", reasons: ["APPLICATION_PERIOD_UNKNOWN"], application: "unknown" },
  { id: "E25", note: "현장 방문, 기간 없음", event: { application_method: "walk_in", application_start_at: null, application_deadline: null }, viewer: U, result: "eligible", reasons: [], application: "not_required" },
  { id: "E26", note: "주최자 문의", event: { application_method: "inquiry" }, viewer: U, result: "eligible", reasons: [], application: "not_required" },
  { id: "E27", note: "방식 unknown", event: { application_method: "unknown" }, viewer: U, result: "unknown", reasons: ["APPLICATION_METHOD_UNKNOWN"], application: "unknown" },
  { id: "E27b", note: "채널 unknown, 계속 계산", event: { application_channel: "unknown" }, viewer: U, result: "unknown", reasons: ["APPLICATION_METHOD_UNKNOWN"], application: "open" },
  { id: "E27c", note: "advance + none은 open 차단", event: { application_channel: "none" }, viewer: U, result: "unknown", reasons: ["APPLICATION_METHOD_UNKNOWN"], application: "unknown" },
  { id: "E34", note: "정원 30, 현재 29", event: { capacity_limit: 30, current_count: 29 }, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E35", note: "정원 30, 현재 30", event: { capacity_limit: 30, current_count: 30 }, viewer: U, result: "eligible", reasons: [], application: "full" },
  { id: "E36", note: "수동 마감", event: { applications_manually_closed_at: kst("2026-11-30 12:00") }, viewer: U, result: "eligible", reasons: [], application: "manually_closed" },
  { id: "E37", note: "수동 마감 + 시작 전", event: { applications_manually_closed_at: kst("2026-11-30 12:00"), application_start_at: kst("2026-12-02 00:00") }, viewer: U, result: "eligible", reasons: [], application: "manually_closed" },
  { id: "E38", note: "마감 지남 + 만석", event: { application_deadline: kst("2026-11-30 00:00"), capacity_limit: 30, current_count: 30 }, viewer: U, result: "ineligible", reasons: ["APPLICATION_CLOSED"], application: "deadline_passed" },
  { id: "E39", note: "외부 채널, 현재 null", event: { application_channel: "external", capacity_limit: 30, current_count: null }, viewer: U, result: "eligible", reasons: [], application: "open" },
  { id: "E40", note: "시작 전 + 만석", event: { application_start_at: kst("2026-12-02 00:00"), capacity_limit: 30, current_count: 30 }, viewer: U, result: "eligible", reasons: [], application: "not_open_yet" },
];

// 7-1 복합 조건
const composite: Case[] = [
  { id: "E29", note: "대학생만 + 기간 없음", event: { eligibility: "students_only", application_start_at: null, application_deadline: null }, viewer: S, result: "unknown", reasons: ["VERIFICATION_REQUIRED", "APPLICATION_PERIOD_UNKNOWN"], application: "unknown" },
  { id: "E30", note: "학교 불일치 + 시작 없음", event: { eligibility: "specific_university", eligible_university: "sogang", start_at: null }, viewer: V_YONSEI, result: "ineligible", reasons: ["TIME_UNKNOWN", "SCHOOL_MISMATCH"], application: "open" },
  { id: "E31", note: "대학생만 + 마감 지남", event: { eligibility: "students_only", application_deadline: kst("2026-11-30 00:00") }, viewer: S, result: "ineligible", reasons: ["VERIFICATION_REQUIRED", "APPLICATION_CLOSED"], application: "deadline_passed" },
  { id: "E32", note: "대학생만 + 연령 unknown", event: { eligibility: "students_only", age_policy: "unknown" }, viewer: S, result: "unknown", reasons: ["VERIFICATION_REQUIRED", "AGE_UNCONFIRMED"], application: "open" },
  { id: "E33", note: "학교 불일치 + 주류", event: { eligibility: "specific_university", eligible_university: "sogang", ...restrictedAlcohol }, viewer: V_YONSEI, result: "ineligible", reasons: ["SCHOOL_MISMATCH"], application: "open", age_check: onsite },
];

describe.each([
  ["참여 대상", audience],
  ["연령", age],
  ["시간·종료 일정", timing],
  ["신청 방식·기간·정원", application],
  ["복합 조건", composite],
])("evaluateEligibility — %s", (_, cases) => {
  it.each(cases)("$id $note", (c) => {
    const out = evaluateEligibility(event(c.event), c.viewer, NOW);
    expect(out.result).toBe(c.result);
    expect(out.reasons).toEqual(c.reasons);
    if (c.application !== undefined) expect(out.application).toBe(c.application);
    expect(out.age_check).toBe(c.age_check ?? "none");
    expect(out.hidden).toBe(c.hidden ?? false);
  });
});

describe("evaluateEligibility — 추가 확인", () => {
  it("'기타' 대학 코드끼리는 같은 학교로 보지 않는다", () => {
    const out = evaluateEligibility(
      event({ eligibility: "specific_university", eligible_university: "other" }),
      { ...VIEWERS.V_YONSEI, verified_university: "other" },
      NOW,
    );
    expect(out.result).toBe("unknown");
    expect(out.reasons).toEqual(["ELIGIBILITY_UNKNOWN"]);
  });

  it("결과에 생년월일을 담지 않는다", () => {
    const out = evaluateEligibility(event(restrictedAlcohol), VIEWERS.U, NOW);
    expect(JSON.stringify(out)).not.toContain("2000-03-01");
  });
});

describe("evaluateEligibility — 대학·캠퍼스 (DATA_CONTRACT v1.0)", () => {
  // 시연용 상하위 관계: 캠퍼스 → 상위 대학
  const parents: Record<string, string> = { yonsei_seoul: "yonsei", yonsei_mirae: "yonsei", myongji_natural: "myongji" };
  const options = { universityParentOf: (code: string) => parents[code] ?? null };
  const verified = (code: string) => ({ ...VIEWERS.V_YONSEI, verified_university: code });
  const specific = (code: string) => event({ eligibility: "specific_university", eligible_university: code });

  it.each([
    ["E42", "대학 전체 조건 + 검증 캠퍼스의 상위 대학 일치", "yonsei", "yonsei_mirae", "eligible", []],
    ["E43", "캠퍼스 한정 + 대학만 확인", "yonsei_mirae", "yonsei", "unknown", ["UNIVERSITY_UNCONFIRMED"]],
    ["E44", "캠퍼스 한정 + 같은 캠퍼스", "yonsei_mirae", "yonsei_mirae", "eligible", []],
    ["E45", "캠퍼스 한정 + 같은 대학 다른 캠퍼스", "yonsei_mirae", "yonsei_seoul", "ineligible", ["SCHOOL_MISMATCH"]],
    ["E46", "캠퍼스 한정 + 다른 대학", "myongji_natural", "yonsei", "ineligible", ["SCHOOL_MISMATCH"]],
    ["E47", "대학 전체 조건 + 다른 대학 캠퍼스", "myongji", "yonsei_mirae", "ineligible", ["SCHOOL_MISMATCH"]],
  ] as const)("%s %s", (_, __, required, viewerCode, result, reasons) => {
    const out = evaluateEligibility(specific(required), verified(viewerCode), NOW, options);
    expect(out.result).toBe(result);
    expect(out.reasons).toEqual(reasons);
  });

  it("상하위 관계를 넘기지 않으면 코드끼리 그대로 비교 (기존 동작)", () => {
    expect(evaluateEligibility(specific("yonsei"), verified("yonsei_mirae"), NOW).reasons).toEqual(["SCHOOL_MISMATCH"]);
  });
});
