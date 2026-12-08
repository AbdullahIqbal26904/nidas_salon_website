"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { fieldError } from "@/lib/api/errors";
import type { SessionEndReason } from "@/lib/auth/session";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { login, loginErrorCleared, verifyMfa } from "../authSlice";
import { isMfaChallenge } from "../types";
import MfaStep from "./MfaStep";

const REASON_MESSAGES: Record<Exclude<SessionEndReason, "logout">, string> = {
  expired: "Your session has expired. Please sign in again.",
  invalid: "Your session is no longer valid. Please sign in again.",
};

interface Challenge {
  mfaToken: string;
  expiresAt: number;
}

export default function LoginForm({ next, reason }: { next: string; reason: SessionEndReason | null }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { loginStatus, loginError } = useAppSelector((s) => s.auth);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // The mfaToken lives in component state only, never in Redux or storage.
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [notice, setNotice] = useState<string | null>(reason && reason !== "logout" ? REASON_MESSAGES[reason] : null);

  useEffect(() => {
    dispatch(loginErrorCleared());
  }, [dispatch]);

  const loading = loginStatus === "loading";

  async function handleCredentials(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const result = await dispatch(login({ email: email.trim(), password }));
    if (!login.fulfilled.match(result)) return;
    if (isMfaChallenge(result.payload)) {
      setChallenge({ mfaToken: result.payload.mfaToken, expiresAt: Date.now() + 5 * 60_000 });
      setPassword("");
    } else {
      router.replace(next);
    }
  }

  async function handleCode(code: string) {
    if (!challenge) return;
    const result = await dispatch(verifyMfa({ mfaToken: challenge.mfaToken, token: code }));
    if (verifyMfa.fulfilled.match(result)) {
      router.replace(next);
    } else if (/expired or invalid/i.test(result.payload?.message ?? "")) {
      backToPassword("Your verification window closed. Please sign in again.");
    }
  }

  function backToPassword(message?: string) {
    setChallenge(null);
    dispatch(loginErrorCleared());
    setNotice(message ?? null);
  }

  if (challenge) {
    return (
      <MfaStep
        expiresAt={challenge.expiresAt}
        loading={loading}
        error={loginError?.message ?? null}
        onSubmit={handleCode}
        onExpired={() => backToPassword("Your verification window closed. Please sign in again.")}
        onCancel={() => backToPassword()}
      />
    );
  }

  const formError = loginError && !loginError.errors ? loginError.message : null;

  return (
    <form onSubmit={handleCredentials} className="flex flex-col gap-4" noValidate>
      {notice && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {notice}
        </p>
      )}
      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}
      <Input
        label="Email"
        type="email"
        autoComplete="username"
        required
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldError(loginError, "email")}
      />
      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldError(loginError, "password")}
      />
      <Button type="submit" size="lg" loading={loading} disabled={!email || !password} className="mt-2 w-full">
        Sign in
      </Button>
    </form>
  );
}
