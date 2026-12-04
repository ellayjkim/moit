import { describe, expect, it } from "vitest";
import { authCookies, parseAuthOrigin } from "./auth-policy";

describe("G1 session boundary", () => {
  it("passes only session chunks and the OAuth verifier to Supabase", () => {
    const names = ["moit_demo_persona", "moit_mode", "moit-auth-session.0",
      "moit-auth-session-code-verifier", "moit-auth-session-forged"];
    expect(authCookies(names.map((name) => ({ name }))).map(({ name }) => name))
      .toEqual(["moit-auth-session.0", "moit-auth-session-code-verifier"]);
  });

  it("leaves a demo-only cookie jar unauthenticated", () => {
    expect(authCookies([{ name: "moit_demo_persona", value: "yonsei" }])).toEqual([]);
  });

  it("allows configured HTTPS and loopback HTTP only", () => {
    expect(parseAuthOrigin("https://moit.example")).toBe("https://moit.example");
    expect(parseAuthOrigin("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
    for (const invalid of [undefined, "http://moit.example", "https://moit.example/path",
      "https://moit.example/?next=external", "https://user@moit.example"]) {
      expect(() => parseAuthOrigin(invalid)).toThrow();
    }
  });
});
