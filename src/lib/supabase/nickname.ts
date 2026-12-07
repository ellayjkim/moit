export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;
export const NICKNAME_PATTERN = "[가-힣A-Za-z0-9]{2,12}";

const nicknamePattern = new RegExp(`^${NICKNAME_PATTERN}$`);

export function normalizeNickname(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const nickname = value.trim();
  return nicknamePattern.test(nickname) ? nickname : null;
}
