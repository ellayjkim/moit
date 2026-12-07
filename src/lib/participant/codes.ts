// 개인 사용자 화면에서 쓰는 카테고리·지역 코드.
// - 카테고리: DATA_CONTRACT 1장 목록(일일호프, 주점, 축제, 공연, 전시, 플리마켓). 코드값은 확정본이 나오면 맞춘다.
// - 지역: docs/STANDARD_CODES.md v0.2 2-2. 참조 테이블(regions)이 생기면 그 데이터로 바꾼다.

export const CATEGORIES = [
  { code: "performance", label: "공연" },
  { code: "exhibition", label: "전시" },
  { code: "festival", label: "축제" },
  { code: "day_hof", label: "일일호프" },
  { code: "pub", label: "주점" },
  { code: "flea_market", label: "플리마켓" },
] as const;

export type CategoryCode = (typeof CATEGORIES)[number]["code"];

export const REGIONS = [
  { code: "sinchon", label: "신촌", group: "sinchon_area" },
  { code: "idae", label: "이대", group: "sinchon_area" },
  { code: "hongdae", label: "홍대", group: "hongdae_area" },
  { code: "hapjeong", label: "합정", group: "hongdae_area" },
  { code: "sangsu", label: "상수", group: "hongdae_area" },
  { code: "yeonnam", label: "연남", group: "hongdae_area" },
  { code: "mangwon", label: "망원", group: "hongdae_area" },
  { code: "seoul_other", label: "서울 기타", group: "other_area" },
  { code: "outside_seoul", label: "서울 외", group: "other_area" },
] as const;

export const REGION_GROUPS = [
  { code: "sinchon_area", label: "신촌·이대" },
  { code: "hongdae_area", label: "홍대·합정·연남" },
  { code: "other_area", label: "그 외 지역" },
] as const;

export type RegionGroupCode = (typeof REGION_GROUPS)[number]["code"];

export function categoryLabel(code: string): string {
  return CATEGORIES.find((c) => c.code === code)?.label ?? "기타";
}

export function regionLabel(code: string | null): string | null {
  if (!code) return null;
  return REGIONS.find((r) => r.code === code)?.label ?? null;
}

export function isCategoryCode(value: string | undefined): value is CategoryCode {
  return CATEGORIES.some((c) => c.code === value);
}

export function isRegionGroupCode(value: string | undefined): value is RegionGroupCode {
  return REGION_GROUPS.some((g) => g.code === value);
}

/** 권역을 고르면 소속 세부 지역 코드 전체로 비교한다. */
export function regionCodesInGroup(group: RegionGroupCode): string[] {
  return REGIONS.filter((r) => r.group === group).map((r) => r.code);
}

export function regionGroupLabel(group: RegionGroupCode | null): string {
  if (!group) return "전체 지역";
  return REGION_GROUPS.find((g) => g.code === group)?.label ?? "전체 지역";
}

// 대학 표시명: docs/STANDARD_CODES.md 1-2(신촌·홍대 인근). 참조 테이블(universities)이 생기면 그 데이터로 바꾼다.
const UNIVERSITY_NAMES: Record<string, string> = {
  yonsei: "연세대학교",
  sogang: "서강대학교",
  ewha: "이화여자대학교",
  hongik: "홍익대학교",
  chugye: "추계예술대학교",
  myongji: "명지대학교",
  kyonggi: "경기대학교",
  mtu: "감리교신학대학교",
};

export function universityName(code: string | null): string | null {
  if (!code) return null;
  return UNIVERSITY_NAMES[code] ?? null;
}
