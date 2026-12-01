import { describe, expect, it } from "vitest";
import { selectionOffset } from "./selection-offset";

describe("selectionOffset", () => {
  it("모바일: 미리보기 카드 높이의 절반만큼 핀을 위로", () => {
    expect(selectionOffset(375, 300)).toEqual({ x: 0, y: 150 });
    expect(selectionOffset(375, 0)).toBeNull();
  });
  it("1024~1279px: 오른쪽 오버레이 패널 절반만큼 핀을 왼쪽으로", () => {
    expect(selectionOffset(1100, 0)).toEqual({ x: 200, y: 0 });
  });
  it("1280px 이상: 패널이 지도 옆이라 보정 없음", () => {
    expect(selectionOffset(1440, 0)).toBeNull();
  });
});

describe("safely (네이버 지도 호출 보호)", () => {
  it("오류를 던져도 밖으로 번지지 않는다", async () => {
    const { safely } = await import("./naver");
    const warn = console.warn;
    console.warn = () => {};
    expect(() =>
      safely(() => {
        throw new TypeError("Cannot read properties of null (reading 'isArray')");
      }),
    ).not.toThrow();
    console.warn = warn;
  });
});
