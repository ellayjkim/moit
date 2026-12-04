import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authCookies, parseAuthOrigin, sessionCookieName } from "./auth-policy";

export async function createG1Client(writeCookies = false) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient(url, key, {
    cookieOptions: { name: sessionCookieName, httpOnly: true,
      secure: process.env.MOIT_AUTH_ORIGIN?.startsWith("https:") ?? true, sameSite: "lax" },
    cookies: {
      getAll: () => authCookies(store.getAll()),
      setAll: (values) => {
        if (writeCookies) {
          for (const { name, value, options } of values) store.set(name, value, options);
        }
      },
    },
  });
}

export function configuredAuthOrigin(): string {
  return parseAuthOrigin(process.env.MOIT_AUTH_ORIGIN);
}
