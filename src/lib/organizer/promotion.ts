export const promotionDays = [3, 7, 14] as const;
export type PromotionDays = typeof promotionDays[number];
export type PromotionStatus = "active" | "paused" | "exhausted" | "ended" | "canceled";

export interface PromotionClock {
  status: PromotionStatus;
  allocated_seconds: number;
  used_seconds: number;
  active_since: string | null;
}

export function promotionSeconds(days: PromotionDays): number {
  return days * 86_400;
}

/** Computes the display and exposure deadline. Only persisted transitions open or close time intervals. */
export function getPromotionUsage(
  clock: PromotionClock,
  now: number,
  boundaries: { eventEnd: string | null; applicationDeadline: string | null },
) {
  const start = clock.active_since === null ? NaN : Date.parse(clock.active_since);
  const active = clock.status === "active" && Number.isFinite(start) && start <= now;
  const end = Math.min(
    ...[boundaries.eventEnd, boundaries.applicationDeadline]
      .map((value) => value === null ? Infinity : Date.parse(value))
      .map((value) => Number.isFinite(value) ? value : Infinity),
  );
  const openSeconds = active ? Math.max(0, (Math.min(now, end) - start) / 1000) : 0;
  const used = Math.min(clock.allocated_seconds, clock.used_seconds + openSeconds);
  const remaining = clock.allocated_seconds - used;
  const expiresAt = active && remaining > 0 && end > now
    ? Math.min(end, start + (clock.allocated_seconds - clock.used_seconds) * 1000)
    : null;
  return {
    used_seconds: used,
    remaining_seconds: remaining,
    active_until: expiresAt === null ? null : new Date(expiresAt).toISOString(),
  };
}
