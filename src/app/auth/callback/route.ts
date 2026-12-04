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
    return Response.redirect(new URL(profile?.birth_date ? "/organizer" : "/auth/complete", origin), 303);
  } catch {
    return new Response(null, { status: 503 });
  }
}
