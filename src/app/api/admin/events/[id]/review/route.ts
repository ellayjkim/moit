import { reviewEvent } from "@/lib/organizer/review";
import { configuredAuthOrigin } from "@/lib/supabase/server";
import { failed, g1Response } from "@/lib/supabase/g1";

export async function POST(request: Request, { params }: RouteContext<"/api/admin/events/[id]/review">) {
  try {
    if (request.headers.get("origin") !== configuredAuthOrigin()) return g1Response(failed("FORBIDDEN"));
  } catch { return g1Response(failed("INTERNAL_ERROR")); }
  const { id } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return g1Response(failed("NOT_FOUND"));
  const body = await request.json().catch(() => null);
  if ((body?.decision !== "approve" && body?.decision !== "reject") ||
    (body.reason !== undefined && (typeof body.reason !== "string" || body.reason.length > 1000))) {
    return g1Response(failed("VALIDATION_ERROR"));
  }
  return g1Response(await reviewEvent(id, body.decision, body.reason ?? ""));
}
