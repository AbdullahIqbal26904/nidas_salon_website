import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { jwtExpiresAt } from "./jwt";

const DEFAULT_SESSION_SECONDS = 60 * 60 * 24;

/** Server-only backend origin. Never needs to reach the browser. */
function backendBase(): string {
  const base = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) throw new Error("BACKEND_API_URL is not set. Add it to .env.local.");
  return base.replace(/\/+$/, "");
}

export function backendUrl(path: string, search = ""): string {
  return `${backendBase()}${path}${search}`;
}

export function jsonError(status: number, message: string) {
  return NextResponse.json({ status: "error", message }, { status, headers: { "Cache-Control": "no-store" } });
}

export interface BackendResult {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

/** JSON call to the backend, used by the session routes. Never throws. */
export async function callBackend(
  path: string,
  init: { method?: string; body?: unknown; token?: string; timeoutMs?: number } = {},
): Promise<BackendResult> {
  try {
    const res = await fetch(backendUrl(path), {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined && { "Content-Type": "application/json" }),
        ...(init.token && { Authorization: `Bearer ${init.token}` }),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { status: "error", message: "Unexpected response from the server." };
    }
    return { status: res.status, body };
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes("BACKEND_API_URL")
        ? error.message
        : "Unable to reach the server. Please try again.";
    return { status: 502, body: { status: "error", message } };
  }
}

/** Passes a backend error through with its status (non-error statuses become 502). */
export function forwardError(result: BackendResult) {
  const status = result.status >= 400 ? result.status : 502;
  const body = result.body?.message ? result.body : { status: "error", message: "Unexpected response from the server." };
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function sessionExpiresAt(token: string): number {
  return jwtExpiresAt(token) ?? Date.now() + DEFAULT_SESSION_SECONDS * 1000;
}

/** Stores the JWT in an httpOnly cookie that lives exactly as long as the token. */
export function setSessionCookie(res: NextResponse, token: string, expiresAt: number) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)),
  });
}

/**
 * Turns a backend login / MFA-verify `data` payload into our response:
 * - MFA challenge: returned as is (the mfaToken is short-lived and cannot call the API).
 * - Success: the JWT goes into the httpOnly cookie; the browser only gets admin + expiresAt.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sessionResponse(data: any) {
  if (data?.mfaPending === true && typeof data.mfaToken === "string") {
    return NextResponse.json(
      { status: "success", data: { mfaPending: true, mfaToken: data.mfaToken, message: data.message } },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (typeof data?.token === "string" && data.admin) {
    const expiresAt = sessionExpiresAt(data.token);
    const res = NextResponse.json(
      { status: "success", data: { admin: data.admin, expiresAt } },
      { headers: { "Cache-Control": "no-store" } },
    );
    setSessionCookie(res, data.token, expiresAt);
    return res;
  }
  return jsonError(502, "Unexpected response from the server.");
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE);
}

/**
 * Defense in depth against CSRF on top of SameSite=Lax: reject state-changing
 * requests whose Origin header names another host.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
