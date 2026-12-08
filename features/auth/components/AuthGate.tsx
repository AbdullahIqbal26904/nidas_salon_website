"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import { loginPath } from "@/lib/auth/session";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { endSession, fetchSession } from "../authSlice";

/** Max delay setTimeout supports (~24.8 days). */
const MAX_TIMEOUT = 2 ** 31 - 1;

/**
 * Wraps every dashboard page. proxy.ts has already checked the cookie; this
 * restores the admin from /admin/me, logs out the moment the token expires,
 * and sends the user to /login when the session ends.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { status, expiresAt, endReason, error } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (status === "idle") dispatch(fetchSession());
  }, [status, dispatch]);

  useEffect(() => {
    if (!expiresAt) return;
    const ms = expiresAt - Date.now();
    if (ms <= 0) {
      dispatch(endSession("expired"));
      return;
    }
    const id = setTimeout(() => dispatch(endSession("expired")), Math.min(ms, MAX_TIMEOUT));
    return () => clearTimeout(id);
  }, [expiresAt, dispatch]);

  useEffect(() => {
    if (status === "unauthenticated") router.replace(loginPath(endReason, pathname));
  }, [status, endReason, pathname, router]);

  if (status === "authenticated") return <>{children}</>;

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-50 px-6 text-center">
        <p className="text-sm font-medium text-stone-900">We couldn&apos;t load your session</p>
        <p className="max-w-sm text-sm text-stone-500">{error?.message}</p>
        <Button variant="secondary" onClick={() => dispatch(fetchSession())}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-400">
      <Spinner />
    </div>
  );
}
