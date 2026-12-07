// 행사 상세 뷰 모델. 서버에서 판정한 뒤 화면에 필요한 값만 넘긴다(생년월일 등은 넘기지 않음).
import { loginHref } from "@/lib/participant/api/live-mode";
import { toMs } from "@/lib/shared/event-state/kst";
import {
  getApplicationLabel,
  getApplyAction,
  getReasonMessage,
  INELIGIBLE_REASONS,
  type ApplyAction,
  type EligibilityResult,
  type Viewer,
} from "@/lib/shared/eligibility";
import { categoryLabel, regionLabel, universityName } from "@/lib/participant/codes";
import {
  daysUntil,
  formatDday,
  formatEventScheduleFull,
  formatFee,
  formatMonthDayWeekday,
  formatMonthDayWeekdayTime,
} from "@/lib/participant/format";
import { judgeEvent } from "./judge";
import { dataLabelOf, type ParticipantEvent, type PosterView } from "./types";

export interface InfoRow {
  label: string;
  value: string;
  note?: string;
  /** 신청 마감 D-day 같은 강조 표시 */
  badge?: string;
}

export type CapacityView =
  /** 내부 신청 + 정원: 현재/정원 막대 */
  | { kind: "progress"; current: number; limit: number; percent: number; remainingText: string; full: boolean }
  /** 내부 신청 + 제한 없음 */
  | { kind: "unlimited" }
  /** 외부·현장: 확인된 총정원만 (현재·잔여 숫자는 표시하지 않음) */
  | { kind: "total"; limit: number };

export interface EventDetailView {
  id: string;
  title: string;
  organizer: string | null;
  officialUrl: string | null;
  poster: PosterView;
  isDemo: boolean;
  dataLabel: string | null;
  demoNote: string | null;
  categoryLabel: string;
  result: EligibilityResult;
  /** 현장 신분증 확인 필요 (연령 제한 행사) */
  onsiteIdCheck: boolean;
  /** 연령 제한 안내에 쓸 기준. 주류 법적 기준 문구는 alcohol이 true일 때만 보인다. */
  ageNotice: { alcohol: boolean; organizerMinAge: number | null } | null;
  applicationLabel: string | null;
  /** 참여 불가 이유(ineligible) 또는 확인이 필요한 점 */
  reasons: { tone: "ineligible" | "check"; text: string }[];
  rows: InfoRow[];
  capacity: CapacityView | null;
  action: ApplyAction;
  updatedText: string | null;
}

/**
 * 숨김(주류 기준 미충족)·종료·취소 행사는 상세도 보여 주지 않는다 → null (404).
 * isLoggedIn은 신청 버튼 문구(로그인하기 등)에만 쓴다.
 */
/**
 * 신청 버튼에 이동 주소를 붙인다. 운영 행사(live)는 로그인 화면(Codex /auth/login)으로 보내고,
 * 운영 신청 제출(F4)은 공동 승인 전까지 열지 않는다(DEVELOPMENT_RULES, Codex 2026-12-07 회신).
 */
export function linkAction(action: ApplyAction, applyHref: string, live: boolean): ApplyAction {
  const applying = action.kind === "apply" || action.kind === "conditional_apply";
  if (live && applying) return { kind: "unavailable", label: "모잇 신청은 준비 중이에요", enabled: false };
  if (applying) return { ...action, href: applyHref };
  if (live && action.kind === "login") return { ...action, href: loginHref(applyHref.replace(/\/apply$/, "")) };
  return action;
}

export function buildEventDetailView(
  event: ParticipantEvent,
  viewer: Viewer | null,
  now: number,
): EventDetailView | null {
  const judged = judgeEvent(event, viewer, now);
  if (judged.hidden || judged.application === null) return null;

  const school = universityName(event.eligible_university);
  const messageContext = { universityName: school, organizerMinAge: event.organizer_min_age };

  const reasons: EventDetailView["reasons"] = [];
  if (judged.result !== "eligible") {
    for (const code of judged.reasons) {
      const text = getReasonMessage(code, messageContext);
      if (text) reasons.push({ tone: INELIGIBLE_REASONS.has(code) ? "ineligible" : "check", text });
    }
  }

  const action = getApplyAction({
    // 운영 행사는 서버가 준 접수 가능 여부. 시연 행사는 공개 조건을 조회 단계에서 이미 걸렀다.
    availability: event.live?.availability ?? "available",
    eligibility: judged,
    event,
    isLoggedIn: viewer !== null,
    links: { applicationUrl: event.application_url, officialUrl: event.official_url },
    messageContext,
  });
  const linkedAction = linkAction(action, `/events/${event.id}/apply`, event.live !== undefined);

  const updated = toMs(event.updated_at);

  return {
    id: event.id,
    title: event.title,
    organizer: event.organizer_name,
    officialUrl: event.official_url,
    poster: event.poster,
    isDemo: dataLabelOf(event) !== null,
    dataLabel: dataLabelOf(event),
    demoNote: event.demo_note ?? null,
    categoryLabel: categoryLabel(event.category),
    result: judged.result,
    onsiteIdCheck: judged.age_check === "onsite_id_required",
    ageNotice:
      event.age_policy === "restricted"
        ? { alcohol: event.alcohol_age_rule_applies, organizerMinAge: event.organizer_min_age }
        : null,
    applicationLabel: getApplicationLabel(judged.application, {
      method: event.application_method,
      applicationStartAt: event.application_start_at,
    }),
    reasons,
    rows: buildRows(event, judged.application === "open", now, school),
    capacity: buildCapacity(event),
    action: linkedAction,
    updatedText: updated === null ? null : `최종 수정 ${formatMonthDayWeekdayTime(updated)}`,
  };
}

function buildRows(event: ParticipantEvent, open: boolean, now: number, school: string | null): InfoRow[] {
  const rows: InfoRow[] = [{ label: "일시", value: formatEventScheduleFull(event) }];

  const place = [event.venue_name, regionLabel(event.region_code)].filter(Boolean).join(" · ");
  rows.push({ label: "장소", value: place || "장소가 확인되지 않았어요" });

  rows.push({
    label: "참가비",
    value: formatFee(event.fee),
    note:
      event.fee && event.application_channel === "internal"
        ? "입금 안내는 신청 승인 후 주최자가 제공해요. 모잇은 결제·환불을 처리하지 않아요."
        : undefined,
  });

  rows.push({ label: "참여 대상", value: audienceText(event, school) });

  const age = ageRow(event);
  if (age) rows.push(age);

  if (event.application_method === "advance") rows.push(periodRow(event, open, now));
  rows.push({ label: "참여 방식", value: methodText(event) });
  return rows;
}

function audienceText(event: ParticipantEvent, school: string | null): string {
  switch (event.eligibility) {
    case "public":
      return "누구나";
    case "students_only":
      return "대학생만";
    case "specific_university":
      return event.eligible_university ? `${school ?? "지정된 학교"} 학생만` : "특정 학교 학생만 (학교 확인 필요)";
    case "unknown":
      return "참여 대상이 확인되지 않았어요";
  }
}

function ageRow(event: ParticipantEvent): InfoRow | null {
  if (event.age_policy === "unrestricted") return null;
  if (event.age_policy === "unknown") return { label: "연령", value: "연령 기준이 확인되지 않았어요" };
  const parts: string[] = [];
  if (event.alcohol_age_rule_applies) parts.push("주류 제공 · 연령 기준은 주류 관련 법적 기준에 따라요");
  if (event.organizer_min_age !== null) parts.push(`만 ${event.organizer_min_age}세 이상`);
  return {
    label: "연령",
    value: parts.length > 0 ? parts.join(" · ") : "연령 제한 (기준 확인 필요)",
    note: "입력한 생년월일 기준으로 판단해요. 실제 확인은 현장 신분증으로 해요.",
  };
}

function periodRow(event: ParticipantEvent, open: boolean, now: number): InfoRow {
  const start = toMs(event.application_start_at);
  const deadline = toMs(event.application_deadline);
  if (deadline === null) return { label: "신청 기간", value: "신청 기간이 확인되지 않았어요" };

  const dateOnly = event.application_deadline_is_date_only;
  const end = dateOnly ? `${formatMonthDayWeekday(deadline - 1)}까지` : formatMonthDayWeekdayTime(deadline);
  const value = start === null ? `${end} (접수 중)` : `${formatMonthDayWeekdayTime(start)} – ${end}`;

  const days = daysUntil(deadline, now, dateOnly);
  return { label: "신청 기간", value, badge: open && days <= 7 ? `마감 ${formatDday(days)}` : undefined };
}

function methodText(event: ParticipantEvent): string {
  switch (event.application_method) {
    case "walk_in":
      return "현장 방문 · 신청 없이 방문";
    case "inquiry":
      return "주최자에게 문의";
    case "unknown":
      return "참여 방법이 확인되지 않았어요";
    case "advance":
      if (event.application_channel === "internal") return "사전 신청 · 모잇에서 신청";
      if (event.application_channel === "external") return "사전 신청 · 공식 신청 링크";
      return "사전 신청 · 신청 방법 확인 필요";
  }
}

function buildCapacity(event: ParticipantEvent): CapacityView | null {
  if (event.application_method !== "advance" || event.application_channel !== "internal") {
    return event.capacity_limit !== null ? { kind: "total", limit: event.capacity_limit } : null;
  }
  if (event.capacity_limit === null) return { kind: "unlimited" };
  const current = event.current_count ?? 0;
  const limit = event.capacity_limit;
  const remaining = Math.max(0, limit - current);
  return {
    kind: "progress",
    current,
    limit,
    percent: limit > 0 ? Math.min(100, Math.round((current / limit) * 100)) : 100,
    remainingText: remaining === 0 ? "정원 마감" : `${remaining}명 추가 신청 가능`,
    full: remaining === 0,
  };
}
