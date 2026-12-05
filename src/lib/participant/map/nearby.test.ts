import { describe, expect, it } from "vitest";
import { distanceMeters, formatDistance, sortItems } from "./nearby";

const SINCHON = { lat: 37.555184, lng: 126.936893 }; // 신촌역
const HONGDAE = { lat: 37.557192, lng: 126.925381 }; // 홍대입구역

describe("현재 위치 기준 거리", () => {
  it("신촌역–홍대입구역 약 1km", () => {
    const d = distanceMeters(SINCHON, HONGDAE);
    expect(d).toBeGreaterThan(950);
    expect(d).toBeLessThan(1100);
    expect(distanceMeters(SINCHON, SINCHON)).toBe(0);
  });

  it("거리 표시", () => {
    expect(formatDistance(0)).toBe("50m");
    expect(formatDistance(349)).toBe("350m");
    expect(formatDistance(1040)).toBe("1km");
    expect(formatDistance(1260)).toBe("1.3km");
    expect(formatDistance(12_400)).toBe("12km");
  });

  it("가까운 순은 위치가 있을 때만, 같은 거리는 원래 순서", () => {
    const items = [
      { id: "far", ...HONGDAE },
      { id: "near-a", ...SINCHON },
      { id: "near-b", ...SINCHON },
    ];
    expect(sortItems(items, "nearest", SINCHON).map((i) => i.id)).toEqual(["near-a", "near-b", "far"]);
    expect(sortItems(items, "recommended", SINCHON).map((i) => i.id)).toEqual(["far", "near-a", "near-b"]);
    expect(sortItems(items, "nearest", null).map((i) => i.id)).toEqual(["far", "near-a", "near-b"]);
  });
});
