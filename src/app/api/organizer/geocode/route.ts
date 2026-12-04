import { configuredAuthOrigin } from "@/lib/supabase/server";
import { getSession } from "@/lib/supabase/g1";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== configuredAuthOrigin()) return new Response(null, { status: 403 });
    const session = await getSession(true);
    if ("error" in session || !session.data?.profile_complete) return new Response(null, { status: 403 });

    const data = await request.json().catch(() => null);
    const query = typeof data?.query === "string" ? data.query.trim() : "";
    if (query.length < 2 || query.length > 150) return new Response(null, { status: 400 });
    const id = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID;
    const secret = process.env.NAVER_MAP_CLIENT_SECRET;
    if (!id || !secret) return new Response(null, { status: 503 });
    const endpoint = new URL("https://maps.apigw.ntruss.com/map-geocode/v2/geocode");
    endpoint.searchParams.set("query", query);
    endpoint.searchParams.set("count", "5");
    const response = await fetch(endpoint, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { "x-ncp-apigw-api-key-id": id, "x-ncp-apigw-api-key": secret, Accept: "application/json" },
    });
    if (!response.ok) return new Response(null, { status: response.status === 429 ? 429 : 503 });
    const result = await response.json();
    if (!Array.isArray(result.addresses)) return new Response(null, { status: 503 });
    const matches = result.addresses.slice(0, 5).flatMap((item: Record<string, unknown>) => {
      const address = item.roadAddress || item.jibunAddress;
      const longitude = Number(item.x);
      const latitude = Number(item.y);
      return typeof address === "string" && typeof item.x === "string" && item.x.trim()
        && typeof item.y === "string" && item.y.trim()
        && longitude >= -180 && longitude <= 180 && latitude >= -90 && latitude <= 90
        ? [{ address, latitude, longitude }] : [];
    });
    return Response.json({ data: matches }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
