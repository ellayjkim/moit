// 시연용 관심 저장(쿠키) — 순수 함수. 로그인·DB 연동 후에는 favorites 테이블로 바꾼다.
// 쿠키 값: { [시연용 이용자 id]: 행사 id[] }. 이용자 항목이 없으면 시연용 기본 저장 목록을 쓴다.

export const DEMO_FAVORITES_COOKIE = "moit_demo_favorites";
export const MAX_FAVORITES = 100;

export type FavoriteStore = Record<string, string[]>;

export function parseFavoriteStore(raw: string | undefined): FavoriteStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: FavoriteStore = {};
    for (const [persona, ids] of Object.entries(value as Record<string, unknown>)) {
      if (!Array.isArray(ids)) continue;
      out[persona] = [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length <= 80))].slice(
        0,
        MAX_FAVORITES,
      );
    }
    return out;
  } catch {
    return {};
  }
}

/** 이 이용자의 저장 목록 (쿠키에 없으면 기본값) */
export function savedIdsFor(store: FavoriteStore, personaId: string, defaults: readonly string[]): string[] {
  return store[personaId] ?? [...defaults];
}

/** 저장 ↔ 해제. 새로 저장한 행사는 맨 앞에 둔다. */
export function toggleId(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, MAX_FAVORITES);
}
