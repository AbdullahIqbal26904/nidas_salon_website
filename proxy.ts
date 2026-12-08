import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { isJwtLive } from "@/lib/server/jwt";

/**
 * Optimistic route protection. Only checks that the session cookie exists and
 * has not expired; the backend verifies the token on every API call.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const live = !!token && isJwtLive(token);
  const { pathname, search } = request.nextUrl;

  if (pathname === "/login") {
    return live ? NextResponse.redirect(new URL("/dashboard", request.url)) : NextResponse.next();
  }

  if (live) return NextResponse.next();

  const url = new URL("/login", request.url);
  url.searchParams.set("next", pathname + search);
  if (token) url.searchParams.set("reason", "expired");
  const res = NextResponse.redirect(url);
  if (token) res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
