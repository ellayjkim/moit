import { describe, expect, it } from "vitest";
import { posterSchema, validatePosterAnalysis } from "./poster-schema";

const blank = { ...Object.fromEntries(posterSchema.required.map((key) => [key, null])),
  missing_fields: ["title", "start_at"], uncertain_fields: [] };

describe("poster draft validator", () => {
  it("preserves unknown values and accepts an explicitly free fee", () => {
    expect(validatePosterAnalysis({ ...blank, fee: 0 })).toMatchObject({ fee: 0, title: null });
  });
  it("rejects protected or missing keys and unsafe links", () => {
    expect(validatePosterAnalysis({ ...blank, review_status: "approved" })).toBeNull();
    expect(validatePosterAnalysis({ ...blank, application_url: "javascript:alert(1)" })).toBeNull();
    const { start_at: start, ...missing } = blank as Record<string, unknown>;
    expect(start).toBeNull();
    expect(validatePosterAnalysis(missing)).toBeNull();
  });
  it("rejects invalid calendar dates and reversed schedules", () => {
    expect(validatePosterAnalysis({ ...blank, start_at: "2026-02-30T19:00+09:00" })).toBeNull();
    expect(validatePosterAnalysis({ ...blank, start_at: "2026-12-10T19:00+09:00",
      end_at: "2026-12-10T18:00+09:00" })).toBeNull();
  });
});
