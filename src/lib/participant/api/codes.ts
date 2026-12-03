// 시연·화면 코드 ↔ 운영 전송값 (계약 '코드 매핑' 표).
import { REGIONS } from "@/lib/participant/codes";
import type { ApiCategory } from "./contract";

const TO_API: Record<string, ApiCategory> = {
  day_hof: "one_day_pub",
  pub: "university_pub",
  festival: "festival",
  performance: "performance",
  exhibition: "exhibition",
  flea_market: "flea_market",
  other: "other",
};

const FROM_API: Record<ApiCategory, string> = {
  one_day_pub: "day_hof",
  university_pub: "pub",
  festival: "festival",
  performance: "performance",
  exhibition: "exhibition",
  flea_market: "flea_market",
  other: "other",
};

/** 화면 카테고리 → 운영 값. 모르는 값은 'other' */
export function toApiCategory(code: string): ApiCategory {
  return TO_API[code] ?? "other";
}

/** 운영 카테고리 → 화면 값 */
export function fromApiCategory(code: ApiCategory): string {
  return FROM_API[code] ?? "other";
}

const REGION_CODES = new Set<string>(REGIONS.map((r) => r.code));

/** 지역은 /catalog 세부 코드. 화면이 모르는 코드는 null(지역 확인 필요)로 둔다 */
export function fromApiRegion(code: string | null): string | null {
  return code && REGION_CODES.has(code) ? code : null;
}

/** 외부 링크는 http(s)만, 내부 경로는 '/'로 시작하는 것만 쓴다 */
export function safeUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
