import { configuredAuthOrigin } from "@/lib/supabase/server";
import { uploadOriginalPoster } from "@/lib/supabase/posters";

export async function POST(request: Request, { params }: RouteContext<"/api/organizer/events/[id]/poster">) {
  try {
    if (request.headers.get("origin") !== configuredAuthOrigin()) return new Response(null, { status: 403 });
    const { id } = await params;
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
    const size = Number(request.headers.get("content-length"));
    if (!size || size > 11 * 1024 * 1024) return new Response(null, { status: 413 });
    const poster = (await request.formData()).get("poster");
    if (!(poster instanceof File)) return new Response(null, { status: 400 });
    const result = await uploadOriginalPoster(id, poster);
    return Response.json(result, { status: "data" in result ? 201 : result.error.code === "UNAUTHENTICATED" ? 401 : 400 });
  } catch { return new Response(null, { status: 503 }); }
}
