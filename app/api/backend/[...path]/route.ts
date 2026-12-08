import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionEndReason } from "@/lib/auth/session";
import { backendUrl, clearSessionCookie, isSameOrigin, jsonError } from "@/lib/server/backend";

/**
 * Authenticated pass-through to the backend.
 *   browser  →  /api/backend/<path>?<query>  →  BACKEND_API_URL/<path>?<query>  + Authorization: Bearer <cookie>
 * The JWT never reaches client-side JS. Bodies are streamed in both directions,
 * so multipart uploads and PDF receipts pass through untouched.
 */

const REQUEST_HEADERS = ["content-type", "accept", "accept-language", "x-expense-owner-password"];
const RESPONSE_HEADERS = ["content-type", "content-disposition", "content-language", "etag", "last-modified"];

type Context = { params: Promise<{ path: string[] }> };

async function handler(req: NextRequest, { params }: Context) {
  const { path } = await params;
  if (path.some((segment) => segment === "." || segment === "..")) return jsonError(400, "Invalid path.");
  const upstreamPath = `/${path.map(encodeURIComponent).join("/")}`;

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  if (hasBody && !isSameOrigin(req)) return jsonError(403, "Cross-origin request blocked.");

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return jsonError(401, "Authentication required. Please provide a valid token.");

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  for (const name of REQUEST_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  let upstream: Response;
  try {
    const body = hasBody ? await req.arrayBuffer() : undefined;
    upstream = await fetch(backendUrl(upstreamPath, req.nextUrl.search), {
      method: req.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const config = error instanceof Error && error.message.includes("BACKEND_API_URL");
    return jsonError(config ? 500 : 502, config ? (error as Error).message : "Unable to reach the server. Please try again.");
  }

  const resHeaders = new Headers({ "Cache-Control": "no-store" });
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) resHeaders.set(name, value);
  }

  // Auth failures: inspect the message so a dead session also loses its cookie.
  if (upstream.status === 401 || upstream.status === 403) {
    const text = await upstream.text();
    let message = "";
    try {
      message = JSON.parse(text)?.message ?? "";
    } catch {}
    const res = new NextResponse(text, { status: upstream.status, headers: resHeaders });
    if (sessionEndReason(upstream.status, message, upstreamPath)) clearSessionCookie(res);
    return res;
  }

  const nullBody = upstream.status === 204 || upstream.status === 304 || req.method === "HEAD";
  return new NextResponse(nullBody ? null : upstream.body, { status: upstream.status, headers: resHeaders });
}

export { handler as GET, handler as HEAD, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
