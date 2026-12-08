import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionEndReason } from "@/lib/auth/session";
import {
  callBackend,
  clearSessionCookie,
  forwardError,
  isSameOrigin,
  jsonError,
  sessionExpiresAt,
  sessionResponse,
} from "@/lib/server/backend";

/** POST /api/session: log in with email + password (step 1, may return an MFA challenge). */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "Cross-origin request blocked.");

  const input = await req.json().catch(() => null);
  const result = await callBackend("/auth/login", {
    method: "POST",
    body: { email: input?.email, password: input?.password },
  });
  if (result.status !== 200 || result.body?.status !== "success") return forwardError(result);
  return sessionResponse(result.body.data);
}

/** GET /api/session: restore the session on page load (validates the cookie via /admin/me). */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return jsonError(401, "Authentication required. Please provide a valid token.");

  const result = await callBackend("/admin/me", { token });
  if (result.status === 200 && result.body?.data?.admin) {
    return NextResponse.json(
      { status: "success", data: { admin: result.body.data.admin, expiresAt: sessionExpiresAt(token) } },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const res = forwardError(result);
  if (sessionEndReason(result.status, result.body?.message ?? "")) clearSessionCookie(res);
  return res;
}

/** DELETE /api/session: log out. The backend call is a courtesy; clearing the cookie is what matters. */
export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "Cross-origin request blocked.");

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await callBackend("/auth/logout", { method: "POST", token, timeoutMs: 5_000 });

  const res = NextResponse.json({ status: "success", message: "Logged out." });
  clearSessionCookie(res);
  return res;
}
