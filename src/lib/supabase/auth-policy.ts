export const sessionCookieName = "moit-auth-session";

const sessionCookie = /^moit-auth-session(?:-code-verifier)?(?:\.\d+)?$/;

export function authCookies<T extends { name: string }>(cookies: T[]): T[] {
  return cookies.filter(({ name }) => sessionCookie.test(name));
}

export function parseAuthOrigin(value: string | undefined): string {
  if (!value) throw new Error("Auth origin is not configured");
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!(url.protocol === "https:" || (loopback && url.protocol === "http:"))
      || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Invalid auth origin");
  }
  return url.origin;
}
