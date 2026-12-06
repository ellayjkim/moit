import type { EventDraftPatch } from "@/lib/supabase/g1";

export const categories = [
  ["one_day_pub", "일일호프"], ["university_pub", "대학 주점"], ["festival", "축제"],
  ["performance", "공연"], ["exhibition", "전시"], ["flea_market", "플리마켓"], ["other", "기타"],
] as const;

export function kstFormValue(value?: string | null) {
  return value ? new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0, 16) : "";
}

export function eventFormIssues(form: FormData): Record<string, string> {
  const issues: Record<string, string> = {};
  const text = (field: string) => String(form.get(field) ?? "").trim();
  const required = (field: string, message: string) => { if (!text(field)) issues[field] = message; };
  required("title", "행사명을 입력해 주세요.");
  required("organizer_name", "주최자 이름을 입력해 주세요.");
  required("category", "카테고리를 선택해 주세요.");
  required("end_schedule_type", "종료 일정 유형을 선택해 주세요.");
  if (text("end_schedule_type") === "scheduled") required("end_at", "종료 일시를 입력해 주세요.");
  for (const field of ["start_at", "end_at", "application_start_at", "application_deadline"]) {
    const value = text(field);
    const time = Date.parse(value + ":00+09:00");
    if (value && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
      || !Number.isFinite(time) || kstFormValue(value + ":00+09:00") !== value)) {
      issues[field] = "유효한 한국 시간 날짜와 시각을 입력해 주세요.";
    }
  }
  const start = text("start_at");
  const end = text("end_at");
  if (start && end && end <= start) issues.end_at = "종료는 행사 시작보다 늦어야 해요.";
  if (text("application_method") === "advance") {
    const channel = text("application_channel");
    if (channel === "external") required("application_url", "공식 신청 링크를 입력해 주세요.");
    if (channel === "internal") {
      required("limited", "정원 제한 여부를 선택해 주세요.");
      const capacity = Number(text("capacity_limit"));
      if (text("limited") === "yes" && (!Number.isInteger(capacity) || capacity < 1)) {
        issues.capacity_limit = "최대 신청 인원을 1명 이상 정수로 입력해 주세요.";
      }
    }
    const opens = text("application_start_at");
    const dateOnly = text("deadline_precision") === "date";
    const deadlineField = dateOnly ? "application_deadline_date" : "application_deadline";
    const closes = text(deadlineField);
    const date = dateOnly && closes ? new Date(closes + "T00:00:00Z") : null;
    if (date && (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== closes)) {
      issues[deadlineField] = "유효한 신청 마감일을 입력해 주세요.";
    } else if (opens && closes && (dateOnly ? opens.slice(0, 10) > closes : opens >= closes)) {
      issues[deadlineField] = "신청 마감은 신청 시작보다 늦어야 해요.";
    }
    if (opens && text("application_open_confirmed") === "on") {
      issues.application_start_at = "신청 시작 시각을 넣거나 ‘시작일 없이 현재 접수 중’만 선택해 주세요.";
    }
  }
  for (const field of ["source_url", "sns_url", "application_url"]) {
    const value = text(field);
    if (!value) continue;
    try {
      if (!["http:", "https:"].includes(new URL(value).protocol)) throw Error();
    } catch {
      issues[field] = "http:// 또는 https://로 시작하는 링크를 입력해 주세요.";
    }
  }
  return issues;
}

export function readEventForm(form: FormData): EventDraftPatch {
  const text = (name: string) => String(form.get(name) ?? "").trim() || null;
  const timestamp = (name: string) => {
    const input = text(name);
    if (!input) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)
      || !Number.isFinite(Date.parse(input + ":00+09:00"))
      || kstFormValue(input + ":00+09:00") !== input) throw new Error("Invalid time");
    return input + ":00+09:00";
  };
  const number = (name: string) => {
    const input = text(name);
    if (input === null) return null;
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) throw new Error("Invalid number");
    return parsed;
  };
  const title = text("title");
  const organizer = text("organizer_name");
  if (!title || !organizer || !categories.some(([code]) => code === text("category"))) throw new Error("Invalid event");
  const endType = text("end_schedule_type");
  if (!["scheduled", "undecided", "ongoing"].includes(endType ?? "")) throw new Error("Invalid schedule");
  const method = text("application_method") ?? "unknown";
  const channel = method === "advance" ? text("application_channel") || "unknown"
    : method === "unknown" ? "unknown" : "none";
  const policy = text("age_policy") ?? "unknown";
  if (channel === "internal" && !["yes", "no"].includes(text("limited") ?? "")) {
    throw new Error("Select capacity policy");
  }
  const capacity = channel === "internal" && text("limited") === "yes" ? number("capacity_limit") : null;
  if (channel === "internal" && text("limited") === "yes" && (!capacity || !Number.isInteger(capacity) || capacity < 1)) {
    throw new Error("Invalid capacity");
  }
  const dateOnly = channel !== "none" && text("deadline_precision") === "date";
  let deadline = dateOnly ? null : timestamp("application_deadline");
  const deadlineDate = text("application_deadline_date");
  if (dateOnly && deadlineDate) {
    const raw = new Date(deadlineDate + "T00:00:00Z");
    if (!Number.isFinite(raw.getTime()) || raw.toISOString().slice(0, 10) !== deadlineDate) throw new Error("Invalid deadline");
    raw.setUTCDate(raw.getUTCDate() + 1);
    deadline = raw.toISOString().slice(0, 10) + "T00:00:00+09:00";
  }
  const start = timestamp("application_start_at");
  return {
    title, organizer_name: organizer, category: text("category") as EventDraftPatch["category"],
    description: text("description"), university: text("university"), venue: text("venue"),
    address: text("address"), region_code: text("region_code"),
    latitude: number("latitude"), longitude: number("longitude"),
    start_at: timestamp("start_at"), end_at: endType === "scheduled" ? timestamp("end_at") : null,
    end_schedule_type: endType as EventDraftPatch["end_schedule_type"],
    fee: number("fee"), eligibility: (text("eligibility") ?? "unknown") as EventDraftPatch["eligibility"],
    eligible_university: text("eligible_university"), eligibility_note: text("eligibility_note"),
    age_policy: policy as EventDraftPatch["age_policy"], age_note: text("age_note"),
    alcohol_age_rule_applies: policy === "restricted" && text("alcohol_age_rule_applies") === "on",
    organizer_min_age: policy === "restricted" ? number("organizer_min_age") : null,
    application_method: method as EventDraftPatch["application_method"],
    application_channel: channel as EventDraftPatch["application_channel"],
    application_start_at: channel === "none" ? null : start,
    application_deadline: channel === "none" ? null : deadline,
    application_open_confirmed: channel !== "none" && !start && deadline !== null && text("application_open_confirmed") === "on",
    application_deadline_is_date_only: dateOnly && deadline !== null,
    application_url: channel === "external" ? text("application_url") : null,
    sns_url: text("sns_url"), source_url: text("source_url"), source_note: text("source_note"),
    capacity_limit: capacity,
  };
}
