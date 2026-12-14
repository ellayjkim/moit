import { cookies } from "next/headers";
import { authReturnCookie, safeReturnPath } from "@/lib/supabase/auth-return";
import { configuredAuthOrigin, createG1Client } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const origin = configuredAuthOrigin();
    if (request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
    const client = await createG1Client(true);
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: new URL("/auth/callback", origin).href },
    });
    if (error || !data.url) return new Response(null, { status: 503 });
    const form = request.headers.has("content-type") ? await request.formData() : null;
    const path = safeReturnPath(form?.get("next")) ?? safeReturnPath(form?.get("returnTo"));
    const store = await cookies();
    store.set(authReturnCookie, path ?? "", {
      httpOnly: true, secure: origin.startsWith("https:"), sameSite: "lax",
      path: "/auth", maxAge: path ? 600 : 0,
    });
    return Response.redirect(data.url, 303);
  } catch {
    return new Response(null, { status: 503 });
  }
}
