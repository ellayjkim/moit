import { configuredAuthOrigin, createG1Client } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const origin = configuredAuthOrigin();
    if (request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
    const client = await createG1Client(true);
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return new Response(null, { status: 503 });
    return Response.redirect(new URL("/auth/login", origin), 303);
  } catch {
    return new Response(null, { status: 503 });
  }
}
