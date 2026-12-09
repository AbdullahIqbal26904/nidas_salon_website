import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import IncomePage from "@/features/income/components/IncomePage";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { callBackend } from "@/lib/server/backend";

export const metadata: Metadata = { title: "Income | Nida's Salon POS" };

/**
 * Owner only. A deep link from anyone else gets a 404 before any client code
 * runs; the client and the API check again. Missing `isOwner` (older backends)
 * counts as not the owner. If /admin/me can't be reached, the client gate and
 * the API's 403 still apply.
 */
export default async function Page() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    const me = await callBackend("/admin/me", { token, timeoutMs: 8_000 });
    if (me.status === 200 && me.body?.data?.admin && me.body.data.admin.isOwner !== true) notFound();
  }
  return <IncomePage />;
}
