// 시연용 맞춤 조건 저장(쿠키) — 순수 함수. 로그인·DB 연동 후에는 profiles(interests, preferred_regions, preferred_max_fee)로 바꾼다.
// 쿠키 값: { [시연용 이용자 id]: SavedPreferences }. 이용자 항목이 없으면 시연용 기본 조건을 쓴다.
import { CATEGORIES, REGIONS } from "@/lib/participant/codes";
import type { SavedPreferences } from "@/lib/participant/demo/personas";

export const DEMO_PREFERENCES_COOKIE = "moit_demo_preferences";

/** 예산 선택지. null = 상관없음, 0 = 무료만 */
export const FEE_OPTIONS: ReadonlyArray<{ value: number | null; label: string }> = [
  { value: null, label: "상관없음" },
  { value: 0, label: "무료만" },
  { value: 5000, label: "5,000원 이하" },
  { value: 10000, label: "10,000원 이하" },
  { value: 20000, label: "20,000원 이하" },
];

export type PreferenceStore = Record<string, SavedPreferences>;

const CATEGORY_CODES = new Set<string>(CATEGORIES.map((c) => c.code));
const REGION_CODES = new Set<string>(REGIONS.map((r) => r.code));
const FEE_VALUES = new Set(FEE_OPTIONS.map((o) => o.value));

/** 알 수 없는 값은 버린다. 빈 목록은 null(조건 없음). 목록 순서는 코드 표 순서로 맞춘다. */
export function sanitizePreferences(input: { interests?: unknown; preferred_regions?: unknown; preferred_max_fee?: unknown }): SavedPreferences {
  const pick = (value: unknown, allowed: Set<string>, order: readonly { code: string }[]) => {
    const set = new Set(Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
    const out = order.map((o) => o.code).filter((c) => allowed.has(c) && set.has(c));
    return out.length > 0 ? out : null;
  };
  const fee = input.preferred_max_fee;
  return {
    interests: pick(input.interests, CATEGORY_CODES, CATEGORIES),
    preferred_regions: pick(input.preferred_regions, REGION_CODES, REGIONS),
    preferred_max_fee: typeof fee === "number" && FEE_VALUES.has(fee) ? fee : null,
  };
}

/** 폼 입력(interest·region 여러 개, fee 하나) → 저장 조건 */
export function preferencesFromForm(form: { getAll(name: string): unknown[]; get(name: string): unknown }): SavedPreferences {
  const fee = String(form.get("fee") ?? "");
  return sanitizePreferences({
    interests: form.getAll("interest").map(String),
    preferred_regions: form.getAll("region").map(String),
    preferred_max_fee: /^\d+$/.test(fee) ? Number(fee) : null,
  });
}

export function parsePreferenceStore(raw: string | undefined): PreferenceStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: PreferenceStore = {};
    for (const [persona, prefs] of Object.entries(value as Record<string, unknown>)) {
      if (prefs && typeof prefs === "object" && !Array.isArray(prefs) && persona.length <= 40) {
        out[persona] = sanitizePreferences(prefs as Record<string, unknown>);
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 이 이용자의 맞춤 조건 (쿠키에 없으면 기본값) */
export function preferencesFor(store: PreferenceStore, personaId: string, defaults: SavedPreferences | undefined): SavedPreferences | undefined {
  return store[personaId] ?? defaults;
}
