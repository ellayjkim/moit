// 시연 모드 스위치 (서버 설정). 시연용 이용자 전환·시연 쿠키는 이 값이 "true"일 때만 동작한다.
// 운영(실제 인증)에서는 설정하지 않는다 → 시연 쿠키가 있어도 무시되고 비로그인으로 판정된다.
// NEXT_PUBLIC_ 접두사를 붙이지 않는다(서버 전용, 클라이언트가 바꿀 수 없음).
export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.MOIT_DEMO_MODE === "true";
}

/**
 * 발표 모드 (서버 설정). 창업 경진대회 등 발표 시연에서 '시연용'·'내부 확인용' 배지와 시연 안내 문구를 숨긴다.
 * 평소 배포에서는 켜지 않는다(DEVELOPMENT_RULES: 가상 데이터는 실제 행사와 구분해 표시).
 */
export function isPresentationMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.MOIT_PRESENTATION_MODE === "true";
}
