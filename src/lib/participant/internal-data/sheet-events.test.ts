import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/lib/shared/eligibility";
import { formatEventSchedule, formatEventScheduleFull } from "@/lib/participant/format";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import {
  buildSheetEvents,
  isInternalData,
  parseSheetCategory,
  parseSheetFee,
  parseSheetRegion,
  parseSheetSchedule,
  sheetRowToEvent,
  venueCoordinates,
  type SheetRow,
} from "./sheet-events";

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
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true" })).toBe(true);
    expect(isInternalData({})).toBe(false);
    expect(isInternalData({ NEXT_PUBLIC_MOIT_INTERNAL_DATA: "true" })).toBe(false);
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", VERCEL_ENV: "production" })).toBe(false); // Production 강제 비활성
    expect(isInternalData({ MOIT_INTERNAL_DATA: "true", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("일정: 하루·기간, 잘못된 값은 null", () => {
    expect(parseSheetSchedule("2026.12.04")).toEqual({ from: "2026-12-04", to: "2026-12-04" });
    expect(parseSheetSchedule("2026.12.07 ~ 2026.12.12")).toEqual({ from: "2026-12-07", to: "2026-12-12" });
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
    const e = sheetRowToEvent(row());
    expect(e).toMatchObject({
      start_at: "2026-12-04T00:00:00+09:00",
      end_at: "2026-12-04T15:00:00.000Z", // 다음 날 00:00 KST
      time_unknown: true,
      eligibility: "unknown",
      age_policy: "unknown",
      application_method: "unknown",
      fee: 5000,
      category: "day_hof",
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

  it("시트 데이터 파일 전체가 변환된다", () => {
    const events = buildSheetEvents();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.is_internal && e.id.startsWith("sheet-"))).toBe(true);
  });
});
