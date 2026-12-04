// KST(UTC+9, 서머타임 없음) 날짜 계산. 모든 함수는 순수 함수다.

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** ISO 8601 문자열을 epoch ms로. 없거나 잘못된 값은 null. */
export function toMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

/** 시각의 KST 날짜 'YYYY-MM-DD' */
export function toKstDate(ms: number): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD'를 [연, 월, 일]로. 형식이 틀리거나 없는 날짜면 null. */
export function parseDate(date: string | null | undefined): [number, number, number] | null {
  if (!date) return null;
  const m = DATE_PATTERN.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return [y, mo, d];
}

/** KST 날짜의 00:00 시각(epoch ms). 형식이 틀리면 null. */
export function kstDayStartMs(date: string | null | undefined): number | null {
  const parts = parseDate(date);
  if (!parts) return null;
  const [y, mo, d] = parts;
  return Date.UTC(y, mo - 1, d) - KST_OFFSET_MS;
}

/** 'MM.DD HH:mm' (KST) */
export function formatKstMonthDayTime(ms: number): string {
  const iso = new Date(ms + KST_OFFSET_MS).toISOString();
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)} ${iso.slice(11, 16)}`;
}

/** 'MM.DD' (KST) */
export function formatKstMonthDay(ms: number): string {
  const iso = new Date(ms + KST_OFFSET_MS).toISOString();
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)}`;
}
