import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookies, sessionCookieName } from "@/lib/supabase/auth-policy";

export async function proxy(request: NextRequest) {
  // Internal originals stay closed until the team defines request-level internal access.
  if (request.nextUrl.pathname.startsWith("/api/participant/internal-posters/")) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const responseCookies = NextResponse.next();
  let response = NextResponse.next({ request });
  if (!url || !key || !authCookies(request.cookies.getAll()).some(
    ({ name }) => name === sessionCookieName || name.startsWith(sessionCookieName + "."),
  )) return response;

  const refreshHeaders = new Headers();
  const client = createServerClient(url, key, {
    cookieOptions: {
      name: sessionCookieName, httpOnly: true,
      secure: process.env.MOIT_AUTH_ORIGIN?.startsWith("https:") ?? true,
      sameSite: "lax",
    },
    cookies: {
      getAll: () => authCookies(request.cookies.getAll()),
      setAll(values, headers) {
        for (const { name, value, options } of values) {
          request.cookies.set(name, value);
          responseCookies.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) refreshHeaders.set(name, value);
        response = NextResponse.next({ request });
        for (const cookie of responseCookies.cookies.getAll()) response.cookies.set(cookie);
        refreshHeaders.forEach((value, name) => response.headers.set(name, value));
      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/api/participant/internal-posters/:path*",
    "/((?!auth/(?:github|callback|logout)(?:/|$)|_next/|favicon.ico|.*\\.[^/]+$).*)",
  ],
};
