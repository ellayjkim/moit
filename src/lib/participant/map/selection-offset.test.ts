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
