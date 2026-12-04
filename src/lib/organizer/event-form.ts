import type { EventDraftPatch } from "@/lib/supabase/g1";

export const categories = [
  ["one_day_pub", "일일호프"], ["university_pub", "대학 주점"], ["festival", "축제"],
  ["performance", "공연"], ["exhibition", "전시"], ["flea_market", "플리마켓"], ["other", "기타"],
] as const;

export function kstFormValue(value?: string | null) {
  return value ? new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0, 16) : "";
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
