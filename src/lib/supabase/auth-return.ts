export const authReturnCookie = "moit-auth-return";

const appOrigins = /^\/(?:home|calendar|me|events|community|report|organizer|admin)(?:\/|$)/;
const localOrigin = "https://moit.invalid";

export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/")
      || /[\\\s\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const rawPath = value.split(/[?#]/, 1)[0];
    const decoded = decodeURIComponent(rawPath);
    if (/[%\\\s\u0000-\u001f\u007f]/.test(decoded) || decoded.startsWith("//")
        || decoded.split("/").some((part) => part === "." || part === "..")) return null;
    const url = new URL(value, localOrigin);
    if (url.origin !== localOrigin || (url.pathname !== "/" && !appOrigins.test(url.pathname))) return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

export function sameOriginReturnPath(referrer: string | null, configuredOrigin: string | undefined): string | null {
  if (!referrer || !configuredOrigin) return null;
  try {
    const url = new URL(referrer);
    return url.origin === new URL(configuredOrigin).origin ? safeReturnPath(url.pathname + url.search) : null;
  } catch {
    return null;
  }
}

export function destinationAfterAuth(value: unknown, mode: string | undefined): string {
  return safeReturnPath(value) ?? (mode === "organizer" ? "/organizer" : "/");
}
