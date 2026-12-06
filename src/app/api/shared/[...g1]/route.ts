import {
  completeProfile, correctMyBirthDate, failed, g1Response, getCatalog, getChatAccess,
  getEventCandidate, getMyBirthDate, getMyProfile, getPaymentDetails, getSession,
  listEventCandidates, listFavorites, listMyApplications, manageApplication,
  setFavorite, updateMyProfile,
} from "@/lib/supabase/g1";
import { getPublicEvent, listPublicEvents } from "@/lib/supabase/f1-server";
import { configuredAuthOrigin } from "@/lib/supabase/server";
import type { Category, EventQuery, MyProfilePatch } from "@/types/g1-contract";

type Props = RouteContext<"/api/shared/[...g1]">;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseQuery(url: string): EventQuery | null {
  const q = new URL(url).searchParams;
  const from = q.get("date_from");
  const to = q.get("date_to");
  const bounds = q.get("bounds")?.split(",");
  const cursor = q.get("cursor");
  if ((from !== null && !validDate(from)) || (to !== null && !validDate(to))
    || (cursor !== null && !uuid.test(cursor))
    || (bounds && (bounds.length !== 4 || bounds.some((n) => !n.trim() || !Number.isFinite(Number(n)))))) return null;
  const [west, south, east, north] = bounds?.map(Number) ?? [];
  return {
    date_from: from ?? undefined, date_to: to ?? undefined,
    cursor: cursor ?? undefined, category: (q.get("category") ?? undefined) as Category | undefined,
    regions: q.getAll("region"), q: q.get("q") ?? undefined,
    bounds: bounds ? { west, south, east, north } : undefined,
  };
}

export async function GET(request: Request, { params }: Props) {
  const { g1 } = await params;
  const path = g1.join("/");
  switch (path) {
    case "session": return g1Response(await getSession(true));
    case "catalog": return g1Response(await getCatalog());
    case "profile/me": return g1Response(await getMyProfile(true));
    case "profile/me/birth-date": return g1Response(await getMyBirthDate(true));
    case "favorites": return g1Response(await listFavorites(true));
    case "applications/me": return g1Response(await listMyApplications(true));
    case "events":
    case "events/candidates": {
      const query = parseQuery(request.url);
      return g1Response(query ? await (path === "events" ? listPublicEvents(query, true) : listEventCandidates(query)) : failed("VALIDATION_ERROR"));
    }
  }
  if (g1.length === 2 && g1[0] === "events" && uuid.test(g1[1])) {
    return g1Response(await getPublicEvent(g1[1], true));
  }
  if (g1.length === 3 && uuid.test(g1[1]) && g1[0] === "events") {
    switch (g1[2]) {
      case "candidate": return g1Response(await getEventCandidate(g1[1]));
      case "chat-access": return g1Response(await getChatAccess(g1[1], true));
      case "payment-details": return g1Response(await getPaymentDetails(g1[1], true));
    }
  }
  return g1Response(failed("NOT_FOUND"));
}

async function mutate(request: Request, { params }: Props) {
  try {
    if (request.headers.get("origin") !== configuredAuthOrigin()) return g1Response(failed("FORBIDDEN"));
  } catch {
    return g1Response(failed("INTERNAL_ERROR"));
  }
  const { g1 } = await params;
  const path = g1.join("/");
  if (request.method === "POST" && g1.length === 3 && g1[0] === "applications"
    && uuid.test(g1[1]) && g1[2] === "cancel") {
    return g1Response(await manageApplication(g1[1], "cancel", true));
  }

  let body: Record<string, unknown>;
  try {
    const input = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input)) return g1Response(failed("VALIDATION_ERROR"));
    body = input;
  } catch {
    return g1Response(failed("VALIDATION_ERROR"));
  }
  if (request.method === "POST" && path === "profile/me/complete") {
    if (typeof body.nickname !== "string" || !validDate(body.birth_date)) return g1Response(failed("VALIDATION_ERROR"));
    return g1Response(await completeProfile(body.nickname, body.birth_date, true));
  }
  if (request.method === "PATCH" && path === "profile/me") {
    return g1Response(await updateMyProfile(body as MyProfilePatch, true));
  }
  if (request.method === "PATCH" && path === "profile/me/birth-date") {
    if (!validDate(body.birth_date)) return g1Response(failed("VALIDATION_ERROR"));
    return g1Response(await correctMyBirthDate(body.birth_date, true));
  }
  if (request.method === "PUT" && g1.length === 2 && g1[0] === "favorites" && uuid.test(g1[1])) {
    if (typeof body.saved !== "boolean") return g1Response(failed("VALIDATION_ERROR"));
    return g1Response(await setFavorite(g1[1], body.saved, true));
  }
  return g1Response(failed("NOT_FOUND"));
}

export const POST = mutate;
export const PATCH = mutate;
export const PUT = mutate;
