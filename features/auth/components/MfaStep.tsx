"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

interface MfaStepProps {
  expiresAt: number;
  loading: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onExpired: () => void;
  onCancel: () => void;
}

function useCountdown(expiresAt: number) {
  const [remaining, setRemaining] = useState(() => Math.max(0, expiresAt - Date.now()));
  useEffect(() => {
    const id = setInterval(() => setRemaining(Math.max(0, expiresAt - Date.now())), 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return remaining;
}

export default function MfaStep({ expiresAt, loading, error, onSubmit, onExpired, onCancel }: MfaStepProps) {
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const remaining = useCountdown(expiresAt);

  useEffect(() => {
    if (remaining === 0) onExpired();
  }, [remaining, onExpired]);

  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000)
    .toString()
    .padStart(2, "0");

  const valid = useRecovery ? code.trim().length > 0 : /^\d{6}$/.test(code);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit(code.trim());
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <div>
        <h2 className="text-base font-semibold text-stone-900">Two-factor verification</h2>
        <p className="mt-1 text-sm text-stone-500">
          {useRecovery
            ? "Enter one of your recovery codes. Each code works only once."
            : "Enter the 6-digit code from your authenticator app."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <Input
        key={useRecovery ? "recovery" : "otp"}
        label={useRecovery ? "Recovery code" : "Authentication code"}
        autoFocus
        autoComplete="one-time-code"
        inputMode={useRecovery ? "text" : "numeric"}
        maxLength={useRecovery ? 64 : 6}
        value={code}
        onChange={(e) => setCode(useRecovery ? e.target.value : e.target.value.replace(/\D/g, ""))}
        className={useRecovery ? "font-mono" : "text-center font-mono text-lg tracking-[0.5em]"}
        hint={`Expires in ${minutes}:${seconds}`}
      />

      <Button type="submit" size="lg" loading={loading} disabled={!valid} className="w-full">
        Verify
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onCancel} className="text-stone-500 hover:text-stone-900">
          ← Back
        </button>
        <button
          type="button"
          onClick={() => {
            setUseRecovery((v) => !v);
            setCode("");
          }}
          className="font-medium text-stone-700 underline-offset-4 hover:underline"
        >
          {useRecovery ? "Use authenticator code" : "Use a recovery code"}
        </button>
      </div>
    </form>
  );
}
