/**
 * Reads a JWT payload WITHOUT verifying its signature. The backend verifies
 * every request; this is only used for cookie lifetime and optimistic redirects.
 */
export function decodeJwtPayload(token: string): { exp?: number; [key: string]: unknown } | null {
  const segment = token.split(".")[1];
  if (!segment) return null;
  try {
    const payload = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
    return payload && typeof payload === "object" ? payload : null;
  } catch {
    return null;
  }
}

/** Expiry in milliseconds since epoch, or null if the token has none / is malformed. */
export function jwtExpiresAt(token: string): number | null {
  const exp = decodeJwtPayload(token)?.exp;
  return typeof exp === "number" ? exp * 1000 : null;
}

export function isJwtLive(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  return typeof payload.exp !== "number" || payload.exp * 1000 > Date.now();
}
