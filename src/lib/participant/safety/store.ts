// 시연용 신고·차단 저장(쿠키) — 순수 함수. 신고 접수·검토·숨김 처리와 차단 저장은 Codex(DB·운영자 화면) 담당이며,
// 연동 후에는 reports·blocks API로 바꾼다. 지금은 사용자 식별자 대신 닉네임으로 차단한다.
// 쿠키 값: { [시연용 이용자 id]: { blocked: 닉네임[], reports: { target, reason, at }[] } }

export const DEMO_SAFETY_COOKIE = "moit_demo_safety";
export const MAX_BLOCKED = 50;
export const MAX_REPORTS = 50;

export const REPORT_REASONS = [
  { code: "spam", label: "스팸·광고" },
  { code: "abuse", label: "욕설·혐오·괴롭힘" },
  { code: "privacy", label: "개인정보 노출" },
  { code: "sexual", label: "음란·불쾌한 내용" },
  { code: "scam", label: "사기·금전 요구" },
  { code: "other", label: "기타" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["code"];

export interface ReportRecord {
  /** chat:<행사 id>:<메시지 id> · post:<글 id> · comment:<글 id>:<댓글 id> */
  target: string;
  reason: ReportReason;
  at: string;
}

export interface SafetyState {
  blocked: string[];
  reports: ReportRecord[];
}

export type SafetyStore = Record<string, SafetyState>;

export const EMPTY_SAFETY: SafetyState = { blocked: [], reports: [] };

const TARGET = /^(chat:[a-z0-9-]{1,80}:[a-z0-9-]{1,40}|post:[a-z0-9-]{1,80}|comment:[a-z0-9-]{1,80}:[a-z0-9-]{1,40})$/;

export function isReportTarget(value: unknown): value is string {
  return typeof value === "string" && TARGET.test(value);
}

export function isReportReason(value: unknown): value is ReportReason {
  return REPORT_REASONS.some((r) => r.code === value);
}

function sanitizeState(value: unknown): SafetyState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { blocked: [], reports: [] };
  const v = value as Record<string, unknown>;
  const blocked = Array.isArray(v.blocked)
    ? [...new Set(v.blocked.filter((n): n is string => typeof n === "string" && n.length > 0 && n.length <= 30))].slice(0, MAX_BLOCKED)
    : [];
  const reports = Array.isArray(v.reports)
    ? v.reports
        .filter(
          (r): r is ReportRecord =>
            !!r && typeof r === "object" && isReportTarget((r as ReportRecord).target) && isReportReason((r as ReportRecord).reason) && typeof (r as ReportRecord).at === "string",
        )
        .slice(0, MAX_REPORTS)
    : [];
  return { blocked, reports };
}

export function parseSafetyStore(raw: string | undefined): SafetyStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: SafetyStore = {};
    for (const [persona, state] of Object.entries(value as Record<string, unknown>)) {
      if (persona.length <= 40) out[persona] = sanitizeState(state);
    }
    return out;
  } catch {
    return {};
  }
}

export function block(state: SafetyState, author: string): SafetyState {
  if (state.blocked.includes(author)) return state;
  return { ...state, blocked: [author, ...state.blocked].slice(0, MAX_BLOCKED) };
}

export function unblock(state: SafetyState, author: string): SafetyState {
  return { ...state, blocked: state.blocked.filter((b) => b !== author) };
}

/** 같은 대상은 한 번만 신고된다 (다시 신고하면 사유만 바뀌지 않고 그대로 둔다) */
export function report(state: SafetyState, target: string, reason: ReportReason, at: string): SafetyState {
  if (state.reports.some((r) => r.target === target)) return state;
  return { ...state, reports: [{ target, reason, at }, ...state.reports].slice(0, MAX_REPORTS) };
}

/** 화면 필터용: 차단한 닉네임과 내가 신고한 대상 */
export interface SafetyFilter {
  blocked: ReadonlySet<string>;
  reported: ReadonlySet<string>;
}

export function toFilter(state: SafetyState): SafetyFilter {
  return { blocked: new Set(state.blocked), reported: new Set(state.reports.map((r) => r.target)) };
}

export const NO_FILTER: SafetyFilter = { blocked: new Set(), reported: new Set() };
