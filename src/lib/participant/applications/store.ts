// 시연용 참가 신청 저장(쿠키) — 순수 함수. 실제 신청(F4)은 Codex 서버 API가 F1 모듈로 재검증하고 applications에 저장한다.
// 연동 후에는 이 파일 대신 신청 API·내 신청 조회를 쓴다.
// 쿠키 값: { [시연용 이용자 id]: DemoApplication[] } — 시연용 기본 신청 내역 위에 덮어쓴다(같은 행사는 쿠키 값이 우선).
import { toMs } from "@/lib/shared/event-state/kst";
import type { ApplicationStatus, DemoApplication } from "@/lib/participant/demo/personas";

export const DEMO_APPLICATIONS_COOKIE = "moit_demo_applications";
export const MAX_APPLICATIONS = 50;

export type ApplicationStore = Record<string, DemoApplication[]>;

const STATUSES: readonly ApplicationStatus[] = ["submitted", "accepted", "rejected", "canceled"];

export function parseApplicationStore(raw: string | undefined): ApplicationStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: ApplicationStore = {};
    for (const [persona, apps] of Object.entries(value as Record<string, unknown>)) {
      if (!Array.isArray(apps) || persona.length > 40) continue;
      out[persona] = apps
        .filter(
          (a): a is DemoApplication =>
            !!a &&
            typeof a === "object" &&
            typeof (a as DemoApplication).event_id === "string" &&
            (a as DemoApplication).event_id.length <= 80 &&
            STATUSES.includes((a as DemoApplication).status) &&
            toMs((a as DemoApplication).applied_at) !== null,
        )
        .slice(0, MAX_APPLICATIONS);
    }
    return out;
  } catch {
    return {};
  }
}

/** 기본 신청 내역 + 쿠키 변경분 (같은 행사는 변경분 우선) */
export function mergeApplications(defaults: readonly DemoApplication[], changes: readonly DemoApplication[]): DemoApplication[] {
  const changed = new Set(changes.map((a) => a.event_id));
  return [...changes, ...defaults.filter((a) => !changed.has(a.event_id))];
}

export function isActive(app: DemoApplication | undefined): boolean {
  return app?.status === "submitted" || app?.status === "accepted";
}

/** 새 신청(승인 대기). 같은 행사의 이전 기록(취소 등)은 대체한다. */
export function upsert(changes: readonly DemoApplication[], app: DemoApplication): DemoApplication[] {
  return [app, ...changes.filter((a) => a.event_id !== app.event_id)].slice(0, MAX_APPLICATIONS);
}

/** 이용자가 취소할 수 있는 신청: 승인 대기·승인이고, 취소되지 않았고, 아직 시작 전인 행사 */
export function canCancelApplication(app: DemoApplication, event: { start_at: string | null; status: string }, now: number): boolean {
  const start = toMs(event.start_at);
  return isActive(app) && event.status !== "canceled" && (start === null || start > now);
}
