import { cookies } from "next/headers";
import { MODE_COOKIE } from "@/lib/shared/mode/mode";
import { authReturnCookie, destinationAfterAuth, safeReturnPath } from "@/lib/supabase/auth-return";
import { configuredAuthOrigin, createG1Client } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const origin = configuredAuthOrigin();
    const code = new URL(request.url).searchParams.get("code");
    const fail = () => Response.redirect(new URL("/auth/login?error=oauth", origin), 303);
    if (!code) return fail();
    const client = await createG1Client(true);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) return fail();
    const { data: profile, error: profileError } = await client.rpc("g1_get_birth_date");
    if (profileError) return fail();
    const store = await cookies();
    const returnPath = safeReturnPath(store.get(authReturnCookie)?.value);
    store.set(authReturnCookie, "", {
      httpOnly: true, secure: origin.startsWith("https:"), sameSite: "lax", path: "/auth", maxAge: 0,
    });
    const target = new URL(profile?.birth_date
      ? destinationAfterAuth(returnPath, store.get(MODE_COOKIE)?.value)
      : "/auth/complete", origin);
    if (!profile?.birth_date && returnPath) target.searchParams.set("returnTo", returnPath);
    return Response.redirect(target, 303);
  } catch {
    return new Response(null, { status: 503 });
  }
}
