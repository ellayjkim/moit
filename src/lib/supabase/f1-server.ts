import "server-only";
import { createClient } from "@supabase/supabase-js";
import { checkSubmission, evaluateServerEvent, type LatestEvent } from "./f1-adapter";
import { failed, getCatalog, getSession, type EventCandidate } from "./g1";
import type { ApplicationDto, ErrorCode, EventQuery, Id, MyProfileDto, Page, PublicEventDto, Result } from "@/types/g1-contract";

type Candidate = EventCandidate & LatestEvent;
type Snapshot = {
  profile: Pick<MyProfileDto, "student_status" | "student_verified" | "verified_affiliation">;
  profile_version: string;
  birth_date: string | null;
  birth_version: string | null;
};

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const rpcErrors: ReadonlySet<string> = new Set([
  "VALIDATION_ERROR", "FORBIDDEN", "NOT_FOUND", "CONDITION_UNKNOWN", "AGE_NOTICE_REQUIRED",
  "DUPLICATE_APPLICATION", "CAPACITY_FULL", "NOT_OPEN_YET", "DEADLINE_PASSED", "MANUALLY_CLOSED",
]);

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<Result<T>> {
  try {
    const service = serviceClient();
    if (!service) return failed("INTERNAL_ERROR");
    const { data, error } = await service.rpc(name, args);
    if (!error) return { data: data as T };
    return failed(/^PT[45][0-9]{2}$/.test(error.code) && rpcErrors.has(error.message)
      ? error.message as ErrorCode : "INTERNAL_ERROR");
  } catch {
    return failed("INTERNAL_ERROR");
  }
}

async function context(writeCookies: boolean) {
  const session = await getSession(writeCookies);
  if ("error" in session) return session;
  const user = session.data;
  const [viewer, catalog] = await Promise.all([
    user ? rpc<Snapshot | null>("g1_f1_viewer", { viewer_id: user.user_id }) : Promise.resolve({ data: null }),
    getCatalog(),
  ]);
  if ("error" in viewer) return viewer;
  if ("error" in catalog) return catalog;
  return { data: { user, viewer: viewer.data, universities: catalog.data.universities } };
}

type Context = Extract<Awaited<ReturnType<typeof context>>, { data: unknown }>["data"];

function decision(candidate: Candidate, ctx: Context, now: number) {
  return evaluateServerEvent(candidate, ctx.viewer?.profile ?? null, ctx.viewer?.birth_date ?? null, ctx.universities, now);
}

function disclose(candidate: Candidate, ctx: Context, now: number): PublicEventDto | null {
  const evaluated = decision(candidate, ctx, now);
  if (!evaluated) return null;
  const {
    review_status, published_at, application_open_confirmed, applications_manually_closed_at,
    ...publicFields
  } = candidate;
  void review_status; void published_at; void application_open_confirmed; void applications_manually_closed_at;
  const promotable = evaluated.eligibility_result === "eligible"
    && (evaluated.application === "open" || evaluated.application === "not_open_yet" || evaluated.application === "not_required");
  return { ...publicFields, ...evaluated, promotion: promotable ? publicFields.promotion : null };
}

export async function listPublicEvents(query: EventQuery, writeCookies = false): Promise<Result<Page<PublicEventDto>>> {
  const ctx = await context(writeCookies);
  if ("error" in ctx) return ctx;
  const rows = await rpc<Page<Candidate>>("g1_f1_list", {
    date_from: query.date_from, date_to: query.date_to, category: query.category,
    regions: query.regions, q: query.q, after_id: query.cursor,
    bounds: query.bounds && [query.bounds.west, query.bounds.south, query.bounds.east, query.bounds.north],
  });
  if ("error" in rows) return rows;
  const now = Date.now();
  const items = rows.data.items.flatMap((row) => {
    const event = disclose(row, ctx.data, now);
    return event ? [event] : [];
  });
  return { data: { items, next_cursor: rows.data.next_cursor } };
}

export async function getPublicEvent(eventId: Id, writeCookies = false): Promise<Result<PublicEventDto>> {
  const ctx = await context(writeCookies);
  if ("error" in ctx) return ctx;
  const row = await rpc<Candidate>("g1_f1_detail", { event_id: eventId });
  if ("error" in row) return row;
  const event = disclose(row.data, ctx.data, Date.now());
  if (!event) return failed("NOT_FOUND");
  // The existing signer rechecks public visibility and only exposes approved derivatives.
  const { signApprovedPoster } = await import("./posters");
  return { data: { ...event, poster_url: await signApprovedPoster(eventId) } };
}

// Kept off HTTP until F1 is merged and the new local permission/race tests pass.
export async function submitApplication(eventId: Id, acknowledged: boolean): Promise<Result<ApplicationDto>> {
  const ctx = await context(true);
  if ("error" in ctx) return ctx;
  const { user, viewer } = ctx.data;
  if (!user) return failed("UNAUTHENTICATED");
  if (!user.profile_complete || !viewer?.birth_version) return failed("FORBIDDEN");
  const row = await rpc<Candidate>("g1_f1_detail", { event_id: eventId });
  if ("error" in row) return row;
  const evaluated = decision(row.data, ctx.data, Date.now());
  const blocked = checkSubmission(row.data, evaluated, acknowledged);
  if (blocked || !evaluated) return failed(blocked ?? "NOT_FOUND");
  return rpc<ApplicationDto>("g1_insert_application", {
    event_id: eventId, applicant_id: user.user_id, expected_event_version: row.data.updated_at,
    expected_profile_version: viewer.profile_version, expected_birth_version: viewer.birth_version,
    checked_age: evaluated.age_check, acknowledged,
  });
}
