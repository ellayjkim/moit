import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { config, proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test");
  vi.stubEnv("MOIT_AUTH_ORIGIN", "https://moit.example");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const requestWith = (cookie: string) =>
  new NextRequest("https://moit.example/organizer", { headers: { cookie } });

describe("session refresh proxy", () => {
  it("matches and denies internal original files even when the route has a file extension", async () => {
    const url = "https://moit.example/api/participant/internal-posters/sheet-0123456789.jpg";
    expect(config.matcher).toContain("/api/participant/internal-posters/:path*");
    vi.stubEnv("MOIT_INTERNAL_DATA", "true");
    const response = await proxy(new NextRequest(url, { headers: { cookie: "moit-auth-session=fake" } }));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("does not create a session from a demo or PKCE cookie", async () => {
    const response = await proxy(requestWith("moit-demo-persona=demo; moit-auth-session-code-verifier=pkce"));
    expect(createServerClient).not.toHaveBeenCalled();
    expect(response.headers.has("set-cookie")).toBe(false);
  });

  it("forwards rotated cookies and preserves the private cache headers", async () => {
    const mock = vi.mocked(createServerClient);
    mock.mockImplementation((_url, _key, options) => ({
      auth: {
        async getClaims() {
          if (!options.cookies || !("getAll" in options.cookies)) throw new Error("Missing cookie adapter");
          expect(await options.cookies.getAll?.()).toEqual([{ name: "moit-auth-session.0", value: "old" }]);
          await options.cookies.setAll?.([
            { name: "moit-auth-session.0", value: "new", options: { httpOnly: true, secure: true, path: "/" } },
          ], { "Cache-Control": "private, no-store" });
          await options.cookies.setAll?.([
            { name: "moit-auth-session.1", value: "", options: { maxAge: 0, path: "/" } },
          ], {});
        },
      },
    }) as ReturnType<typeof createServerClient>);

    const request = requestWith("moit-auth-session.0=old; moit-demo-persona=demo");
    const response = await proxy(request);
    expect(request.cookies.get("moit-auth-session.0")?.value).toBe("new");
    expect(response.cookies.get("moit-auth-session.0")).toMatchObject({ value: "new", httpOnly: true, secure: true });
    expect(response.cookies.get("moit-auth-session.1")?.maxAge).toBe(0);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
