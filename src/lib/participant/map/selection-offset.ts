// 선택한 핀이 미리보기 카드·오버레이 패널에 가려지지 않도록 지도를 얼마나 더 옮길지 계산한다.
// 반환값은 map.panBy()에 넘기는 픽셀 이동량이다(+y = 지도 중심을 아래로 → 핀이 위로 올라감).

export const DESKTOP_MIN_WIDTH = 1024;
export const WIDE_MIN_WIDTH = 1280;
export const OVERLAY_PANEL_WIDTH = 400;

export function selectionOffset(viewportWidth: number, previewCardHeight: number): { x: number; y: number } | null {
  if (viewportWidth >= WIDE_MIN_WIDTH) return null; // 1280px 이상: 상세 패널이 지도 옆에 고정 → 보정 없음
  if (viewportWidth >= DESKTOP_MIN_WIDTH) {
    // 1024~1279px: 오른쪽 400px 오버레이 → 핀을 남은 왼쪽 영역 가운데로
    return { x: OVERLAY_PANEL_WIDTH / 2, y: 0 };
  }
  // 모바일: 아래 미리보기 카드 → 핀을 카드 위 남은 영역 가운데로
  if (previewCardHeight <= 0) return null;
  return { x: 0, y: Math.round(previewCardHeight / 2) };
}
