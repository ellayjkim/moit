// 시연 모드 스위치 (서버 설정). 시연용 이용자 전환·시연 쿠키는 이 값이 "true"일 때만 동작한다.
// 운영(실제 인증)에서는 설정하지 않는다 → 시연 쿠키가 있어도 무시되고 비로그인으로 판정된다.
// NEXT_PUBLIC_ 접두사를 붙이지 않는다(서버 전용, 클라이언트가 바꿀 수 없음).
type Env = Record<string, string | undefined>;

/**
 * Vercel Production 배포인지 (Vercel이 서버에 넣어 주는 VERCEL_ENV).
 */
export function isProductionDeployment(env: Env = process.env): boolean {
  return env.VERCEL_ENV === "production";
}

/**
 * 시연·내부 자료·발표 모드를 켜도 되는 환경인지 — 확인된 비운영 환경만 true (실패 닫힘).
 * - Vercel Preview·Development 배포 (VERCEL_ENV=preview|development)
 * - 로컬 개발 서버(next dev)·테스트 (NODE_ENV=development|test, Vercel 변수 없음)
 * 그 밖(Production, Vercel 외 호스팅, 환경을 알 수 없는 next start 등)은 모두 끈다.
 * 로컬에서 프로덕션 빌드로 시연을 확인할 때는 VERCEL_ENV=preview를 직접 지정한다.
 */
export function isVerifiedNonProduction(env: Env = process.env): boolean {
  if (env.VERCEL_ENV !== undefined) return env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "development";
  if (env.VERCEL !== undefined) return false; // Vercel인데 배포 구분을 알 수 없음
  return env.NODE_ENV === "development" || env.NODE_ENV === "test";
}

export function isDemoMode(env: Env = process.env): boolean {
  return env.MOIT_DEMO_MODE === "true" && isVerifiedNonProduction(env);
}

/**
 * 발표 모드 (서버 설정). 창업 경진대회 등 발표 시연에서 '시연용'·'내부 확인용' 배지와 시연 안내 문구를 숨긴다.
 * 평소 배포에서는 켜지 않는다(DEVELOPMENT_RULES: 가상 데이터는 실제 행사와 구분해 표시).
 * 표시만 바꾸고 권한·데이터에는 영향을 주지 않는다. 확인된 비운영 환경에서만 켜진다.
 */
export function isPresentationMode(env: Env = process.env): boolean {
  return env.MOIT_PRESENTATION_MODE === "true" && isVerifiedNonProduction(env);
}
