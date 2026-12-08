import type { NextRequest } from "next/server";
import { callBackend, forwardError, isSameOrigin, jsonError, sessionResponse } from "@/lib/server/backend";

/** POST /api/session/mfa: login step 2, exchange mfaToken + authenticator/recovery code for a session. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "Cross-origin request blocked.");

  const input = await req.json().catch(() => null);
  const result = await callBackend("/auth/mfa/verify", {
    method: "POST",
    body: { mfaToken: input?.mfaToken, token: input?.token },
  });
  if (result.status !== 200 || result.body?.status !== "success") return forwardError(result);
  return sessionResponse(result.body.data);
}
