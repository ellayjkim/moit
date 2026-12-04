const textFields = [
  "title", "description", "university", "organizer_name", "start_at", "end_at",
  "venue", "address", "eligible_university", "eligibility_note", "age_note",
  "application_start_at", "application_deadline", "application_url", "sns_url",
] as const;
const enums = {
  category: ["one_day_pub", "university_pub", "festival", "performance", "exhibition", "flea_market", "other"],
  eligibility: ["public", "students_only", "specific_university", "unknown"],
  age_policy: ["unrestricted", "restricted", "unknown"],
  application_method: ["walk_in", "advance", "inquiry", "unknown"],
} as const;
const enumValues: Readonly<Record<string, readonly string[]>> = enums;
const dates = new Set(["start_at", "end_at", "application_start_at", "application_deadline"]);
const links = new Set(["application_url", "sns_url"]);
const fields = [...textFields, ...Object.keys(enums), "fee", "missing_fields", "uncertain_fields"];
export const posterSchema = {
  type: "object",
  additionalProperties: false,
  required: fields,
  properties: {
    ...Object.fromEntries(textFields.map((key) => [key, { type: ["string", "null"] }])),
    ...Object.fromEntries(Object.entries(enums).map(([key, values]) =>
      [key, { type: ["string", "null"], enum: [...values, null] }])),
    fee: { type: ["integer", "null"], minimum: 0 },
    missing_fields: { type: "array", items: { type: "string" } },
    uncertain_fields: { type: "array", items: { type: "string" } },
  },
};

export type PosterAnalysis = Record<(typeof textFields)[number] | keyof typeof enums, string | null> & {
  fee: number | null;
  missing_fields: string[];
  uncertain_fields: string[];
};

function validTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\+09:00$/.test(value)) return false;
  const day = new Date(value.slice(0, 10) + "T00:00:00Z");
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value.slice(0, 10);
}

export function validatePosterAnalysis(input: unknown): PosterAnalysis | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== fields.length || fields.some((key) => !Object.hasOwn(value, key))) return null;
  for (const key of [...textFields, ...Object.keys(enums)]) {
    const field = value[key];
    if (field === null) continue;
    if (typeof field !== "string" || field.length > 4000 || !field.trim()) return null;
    if (Object.hasOwn(enums, key) && !enumValues[key].includes(field)) return null;
    if (dates.has(key) && !validTimestamp(field)) return null;
    if (links.has(key)) {
      try {
        const url = new URL(field);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
      } catch { return null; }
    }
  }
  if (value.fee !== null && (typeof value.fee !== "number" || !Number.isSafeInteger(value.fee)
    || value.fee < 0 || value.fee > 2147483647)) return null;
  for (const key of ["missing_fields", "uncertain_fields"]) {
    const array = value[key];
    if (!Array.isArray(array) || array.length > fields.length
      || array.some((name) => typeof name !== "string" || !fields.slice(0, -2).includes(name))) return null;
  }
  for (const [start, end] of [["start_at", "end_at"], ["application_start_at", "application_deadline"]]) {
    if (typeof value[start] === "string" && typeof value[end] === "string"
      && Date.parse(value[start]) >= Date.parse(value[end])) return null;
  }
  return value as PosterAnalysis;
}
