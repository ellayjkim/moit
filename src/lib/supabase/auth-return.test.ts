import { describe, expect, it } from "vitest";
import { destinationAfterAuth, safeReturnPath, sameOriginReturnPath } from "./auth-return";

describe("OAuth return paths", () => {
  it("preserves an allowed path and query and uses the last display mode as a fallback", () => {
    expect(destinationAfterAuth("/organizer/events?view=active", "participant")).toBe("/organizer/events?view=active");
    expect(destinationAfterAuth(null, "organizer")).toBe("/organizer");
    expect(destinationAfterAuth(undefined, "participant")).toBe("/");
  });

  it("falls back to a same-origin page for existing login links", () => {
    expect(sameOriginReturnPath("https://moit.invalid/me?tab=1", "https://moit.invalid")).toBe("/me?tab=1");
    expect(sameOriginReturnPath("https://other.invalid/me", "https://moit.invalid")).toBeNull();
  });

  it.each([
    "//example.com", "/\\example.com", "/%2fexample.com", "/%252fexample.com",
    "https://example.com", "/organizer/../api/shared", "/organizer/%2e%2e/api/shared",
    "/auth/callback?code=abc", "/api/shared/session", "/organizer%0a", ["/organizer"],
  ])("rejects %j", (path) => {
    expect(safeReturnPath(path)).toBeNull();
  });
});
