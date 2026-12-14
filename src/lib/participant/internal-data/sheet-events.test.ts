import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/lib/shared/eligibility";
import { formatEventSchedule, formatEventScheduleFull } from "@/lib/participant/format";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import {
  buildSheetDemoEvents,
  buildSheetEvents,
  readPrivateSheetRows,
  isInternalData,
  parseSheetMethod,
  parseSheetScope,
  parseSheetTarget,
  parseSheetCategory,
  parseSheetFee,
  parseSheetRegion,
  parseSheetSchedule,
  sheetRowToEvent,
  venueCoordinates,
  type SheetRow,
} from "./sheet-events";
import demoSheetFile from "./sheet-demo-events.json";

const row = (over: Partial<SheetRow> = {}): SheetRow => ({
  id: "sheet-0123456789",
  row: 3,
  title: "달밤의 버저비터",
  category: "일일호프",
  organizer: "○○대학교 농구부",
  schedule: "2026.12.04",
  venue: "신촌 바플라이 2호점",
  fee: "5000",
  source_url: "https://www.instagram.com/p/example/",
  poster_file: "sheet-0123456789.jpg",
  ...over,
});

describe("수집 시트 해석", () => {
  it("내부 데이터 스위치는 서버 설정 MOIT_INTERNAL_DATA=true일 때만", () => {
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", NODE_ENV: "development" })).toBe(true);
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", NODE_ENV: "production" })).toBe(false); // 환경 미확인 → 끔
    expect(isInternalData({ NODE_ENV: "development" })).toBe(false);
    expect(isInternalData({ NEXT_PUBLIC_MOIT_INTERNAL_DATA: "true", NODE_ENV: "development" })).toBe(false);
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", VERCEL_ENV: "production" })).toBe(false); // Production 강제 비활성
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("일정: 하루·기간, 잘못된 값은 null", () => {
    expect(parseSheetSchedule("2026.12.04")).toEqual({ from: "2026-12-04", to: "2026-12-04", fromTime: null, toTime: null });
    expect(parseSheetSchedule("2026.12.07 ~ 2026.12.12")).toEqual({ from: "2026-12-07", to: "2026-12-12", fromTime: null, toTime: null });
    expect(parseSheetSchedule("2026.12.06 19:00")).toEqual({ from: "2026-12-06", to: "2026-12-06", fromTime: "19:00", toTime: null });
    expect(parseSheetSchedule("2026.12.11 18:00 ~ 23:00")).toEqual({ from: "2026-12-11", to: "2026-12-11", fromTime: "18:00", toTime: "23:00" });
    expect(parseSheetSchedule("12월 중")).toBeNull();
  });

  it("참가비: 숫자·무료·모름", () => {
    expect(parseSheetFee("5000")).toBe(5000);
    expect(parseSheetFee("10,000원")).toBe(10000);
    expect(parseSheetFee("무료")).toBe(0);
    expect(parseSheetFee("")).toBeNull();
    expect(parseSheetFee("정보 X")).toBeNull();
  });

  it("지역·카테고리", () => {
    expect(parseSheetRegion("신촌 바플라이 2호점")).toBe("sinchon");
    expect(parseSheetRegion("홍익대학교 서울캠퍼스 문헌관")).toBe("hongdae");
    expect(parseSheetRegion("북아현 아트홀")).toBe("seoul_other");
    expect(parseSheetRegion("어딘가")).toBeNull();
    expect(parseSheetCategory("공연")).toBe("performance");
    expect(parseSheetCategory("버스킹")).toBe("other");
  });

  it("행사 변환: 날짜만(시간 확인 필요), 모르는 조건은 확인 필요, 포스터는 내부 API 주소", () => {
    const e = sheetRowToEvent(row({ category: "전시" }));
    expect(e).toMatchObject({
      start_at: "2026-12-04T00:00:00+09:00",
      end_at: "2026-12-04T15:00:00.000Z", // 다음 날 00:00 KST
      time_unknown: true,
      eligibility: "unknown",
      age_policy: "unknown",
      application_method: "unknown",
      fee: 5000,
      category: "exhibition",
      region_code: "sinchon",
      is_internal: true,
      is_demo: false,
      official_url: "https://www.instagram.com/p/example/",
      poster: { kind: "image", url: "/api/participant/internal-posters/sheet-0123456789.jpg" },
    });
    expect(formatEventSchedule(e)).toBe("12.04(금)");
    expect(formatEventScheduleFull(e)).toBe("2026.12.04(금) · 시간 확인 필요");
    expect(evaluateEligibility(e, null, NOW).result).toBe("unknown");
  });

  it("기간 행사와 지난 행사", () => {
    const span = sheetRowToEvent(row({ schedule: "2026.12.07 ~ 2026.12.12" }));
    expect(formatEventSchedule(span)).toBe("12.07(월) – 12.12(토)");
    const past = sheetRowToEvent(row({ schedule: "2026.09.02" }));
    expect(evaluateEligibility(past, null, NOW).application).toBeNull(); // 종료 → 목록에서 자동 제외
  });

  it("장소 좌표: 주소를 확인한 장소만 지도에 놓고, 모르는 장소는 null", () => {
    expect(venueCoordinates("신촌 바플라이 2호점")).toMatchObject({ latitude: expect.any(Number), longitude: expect.any(Number) });
    expect(sheetRowToEvent(row()).latitude).toBeCloseTo(37.558, 2);
    expect(venueCoordinates("홍대 씨어터")).toBeNull(); // 같은 이름이 여러 곳이라 주소 미확정
    expect(venueCoordinates("어딘가")).toBeNull();
    expect(sheetRowToEvent(row({ venue: "어딘가" })).latitude).toBeNull();
  });

  it("구분 열: 비어 있거나 실제면 내부 확인용, 가상·demo는 시연용", () => {
    expect(parseSheetScope("")).toBe("research");
    expect(parseSheetScope("실제·내부 조사")).toBe("research");
    expect(parseSheetScope("실제·참고 후보")).toBe("reference");
    expect(parseSheetScope("가상·demo")).toBe("demo");
  });

  it("참여 대상: 명확한 문구만 읽고, 일일호프·주점은 법정 연령 기준", () => {
    expect(parseSheetTarget("누구나", "performance")).toEqual({ eligibility: "public", age_policy: "unrestricted", alcohol_age_rule_applies: false });
    expect(parseSheetTarget("일반 관람", "exhibition").eligibility).toBe("public");
    expect(parseSheetTarget("02~07년생 대학생", "day_hof")).toEqual({ eligibility: "students_only", age_policy: "restricted", alcohol_age_rule_applies: true });
    expect(parseSheetTarget("법정 주류 허용 연령 충족자", "day_hof").eligibility).toBe("public");
    expect(parseSheetTarget("법정 주류 허용 연령 충족 대학생", "pub").eligibility).toBe("students_only");
    expect(parseSheetTarget("법정 주류 허용 연령 충족 소속 대학 재학생", "pub").eligibility).toBe("unknown"); // 학교를 모름
    expect(parseSheetTarget("관람 연령 확인 필요", "performance")).toEqual({ eligibility: "unknown", age_policy: "unknown", alcohol_age_rule_applies: false });
    expect(parseSheetTarget("", "performance").eligibility).toBe("unknown");
  });

  it("참여 방식: 자유 참여는 신청 없음, 모잇 사전 신청만 서비스 안 신청", () => {
    expect(parseSheetMethod("자유 참여")).toEqual({ method: "walk_in", channel: "none" });
    expect(parseSheetMethod("자유 관람")).toEqual({ method: "walk_in", channel: "none" });
    expect(parseSheetMethod("모잇 사전 신청")).toEqual({ method: "advance", channel: "internal" });
    expect(parseSheetMethod("사전 신청 및 현장 예매")).toEqual({ method: "advance", channel: "external" });
    expect(parseSheetMethod("사전 예매·잔여석 현장 판매")).toEqual({ method: "advance", channel: "external" });
    expect(parseSheetMethod("")).toEqual({ method: "unknown", channel: "unknown" });
  });

  it("가상 행사: 시연용 표시, 시각·신청 반영, 포스터는 글자 포스터", () => {
    const e = sheetRowToEvent(
      row({ title: "신촌 윈터 나이트", schedule: "2026.12.11 18:00 ~ 23:00", target: "법정 주류 허용 연령 충족자", method: "모잇 사전 신청", scope: "가상·demo", venue: "신촌역 인근" }),
    );
    expect(e).toMatchObject({
      is_demo: true,
      is_internal: false,
      start_at: "2026-12-11T18:00:00+09:00",
      end_at: "2026-12-11T23:00:00+09:00",
      time_unknown: false,
      alcohol_age_rule_applies: true,
      application_channel: "internal",
      application_open_confirmed: true,
      application_deadline: "2026-12-11T18:00:00+09:00",
      poster: { kind: "block" },
    });
    expect(e.latitude).not.toBeNull();
    expect(evaluateEligibility(e, { student_status: "student", student_verified: false, verified_university: null, birth_date: "2000-01-01" }, NOW).result).toBe("eligible");
    expect(evaluateEligibility(e, { student_status: "student", student_verified: false, verified_university: null, birth_date: "2010-01-01" }, NOW).hidden).toBe(true);
  });

  it("시트 데이터: 실제 행은 비공개 폴더에서만 읽고, 가상 행은 시연용으로 나뉜다", () => {
    const rows: SheetRow[] = [
      { id: "sheet-0000000001", row: 3, title: "실제 공연", category: "공연", organizer: "", schedule: "2026.12.20", venue: "", fee: "", source_url: null, poster_file: "sheet-0000000001.jpg", scope: "실제·내부 조사" },
      { id: "sheet-0000000002", row: 4, title: "섞인 가상 행", category: "축제", organizer: "", schedule: "2026.12.20", venue: "", fee: "", source_url: null, poster_file: null, scope: "가상·demo" },
    ];
    const real = buildSheetEvents(rows);
    const demo = buildSheetDemoEvents();
    expect(real.map((e) => e.id)).toEqual(["sheet-0000000001"]);
    expect(readPrivateSheetRows("/nonexistent-moit-dir")).toEqual([]);
    expect(demo.length).toBeGreaterThan(0);
    expect(real.every((e) => e.is_internal && !e.is_demo && e.id.startsWith("sheet-"))).toBe(true);
    expect(demo.every((e) => e.is_demo && !e.is_internal && e.poster.kind === "block")).toBe(true);
    expect(new Set([...real, ...demo].map((e) => e.id)).size).toBe(real.length + demo.length);
  });

  it("저장소에 올라가는 시트 파일에는 가상 행만 있고 포스터 원본을 가리키지 않는다 (#24)", () => {
    const committed = demoSheetFile.events as SheetRow[];
    expect(committed.length).toBeGreaterThan(0);
    expect(committed.every((r) => parseSheetScope(r.scope) === "demo" && r.poster_file === null)).toBe(true);
    expect("sheet_id" in demoSheetFile).toBe(false);
  });
});
