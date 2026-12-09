/**
 * Session rules shared by the browser (Axios interceptor) and the server
 * (route handlers, proxy.ts). No Node- or browser-only APIs in here.
 */

export const SESSION_COOKIE = "nidas_pos_session";

export type SessionEndReason = "expired" | "invalid" | "logout";

/**
 * Routes whose 401/403 responses are about a second credential, not the session.
 * `/api/income` answers 401 for a missing or wrong owner password and 403 for a
 * non-owner admin; neither must log the user out.
 */
const OWNER_SCOPED_PATHS = ["/api/income"];

const isOwnerScoped = (path?: string) =>
  !!path && OWNER_SCOPED_PATHS.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));

/** Decides whether an error response means the session is over, and why. */
export function sessionEndReason(status: number, message: string, path?: string): SessionEndReason | null {
  if (isOwnerScoped(path)) {
    // Only the session-token messages end the session here; "Invalid owner password." and
    // "Owner password is required…" are about the second factor.
    if (status !== 401) return null;
    if (/token has expired/i.test(message)) return "expired";
    if (/invalid token|authentication required/i.test(message)) return "invalid";
    return null;
  }
  if (status === 401) return /expired/i.test(message) ? "expired" : "invalid";
  // Wrong token type (e.g. an mfaToken used as a session token).
  if (status === 403 && /admin access required/i.test(message)) return "invalid";
  return null;
}

/** Only allow same-site relative redirects after login (blocks open redirects). */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/dashboard";
  return next;
}

export function loginPath(reason?: SessionEndReason | null, next?: string) {
  const params = new URLSearchParams();
  if (reason && reason !== "logout") params.set("reason", reason);
  if (next && reason !== "logout") params.set("next", next);
  const qs = params.toString();
  return qs ? `/login?${qs}` : "/login";
}
