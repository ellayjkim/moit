import { describe, expect, it } from "vitest";
import { eventFormIssues, readEventForm } from "./event-form";

function input() {
  const form = new FormData();
  for (const [name, value] of Object.entries({ title: "테스트 행사", organizer_name: "모잇", category: "performance",
    end_schedule_type: "undecided", application_method: "advance", application_channel: "internal", limited: "no" })) {
    form.set(name, value);
  }
  return form;
}
describe("organizer form", () => {
  it("preserves a date-only deadline as next KST midnight", () => {
    const form = input();
    form.set("deadline_precision", "date");
    form.set("application_deadline_date", "2026-12-31");
    form.set("application_open_confirmed", "on");
    expect(readEventForm(form)).toMatchObject({
      application_deadline: "2027-01-01T00:00:00+09:00", application_open_confirmed: true,
      application_deadline_is_date_only: true, end_at: null,
    });
  });
  it("requires a positive capacity when enabled", () => {
    const form = input();
    form.set("limited", "yes");
    form.set("capacity_limit", "0");
    expect(() => readEventForm(form)).toThrow();
  });
});

describe("field-level validation", () => {
  it("keeps an incomplete draft saveable while checking required draft fields", () => {
    const form = input();
    expect(eventFormIssues(form)).toEqual({});
    form.delete("category");
    form.set("end_schedule_type", "scheduled");
    expect(Object.keys(eventFormIssues(form))).toEqual(["category", "end_at"]);
  });

  it("rejects reversed KST dates and accepts a deadline on the same calendar day", () => {
    const form = input();
    form.set("end_schedule_type", "scheduled");
    form.set("start_at", "2026-12-05T18:00");
    form.set("end_at", "2026-12-05T17:00");
    form.set("application_start_at", "2026-12-04T09:00");
    form.set("deadline_precision", "date");
    form.set("application_deadline_date", "2026-12-04");
    expect(Object.keys(eventFormIssues(form))).toEqual(["end_at"]);
    form.set("application_deadline_date", "2026-12-03");
    expect(Object.keys(eventFormIssues(form))).toEqual(["end_at", "application_deadline_date"]);
  });
});
