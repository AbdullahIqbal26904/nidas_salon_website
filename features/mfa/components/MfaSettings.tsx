"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import { showToast } from "@/store/slices/uiSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  confirmMfa,
  disableMfa,
  enableMfa,
  fetchMfaStatus,
  mfaErrorCleared,
  mfaReset,
  mfaSetupCancelled,
  startMfaSetup,
} from "../mfaSlice";
import RecoveryCodesModal from "./RecoveryCodesModal";

/** 6-digit authenticator code form, reused by confirm / enable / disable. */
function CodeForm({
  submitLabel,
  variant = "primary",
  onSubmit,
}: {
  submitLabel: string;
  variant?: "primary" | "danger";
  onSubmit: (code: string) => Promise<boolean>;
}) {
  const [code, setCode] = useState("");
  const { actionStatus, error } = useAppSelector((s) => s.mfa);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSubmit(code)) setCode("");
      }}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >
      <div className="sm:w-56">
        <Input
          aria-label="Authentication code"
          placeholder="6-digit code"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="font-mono tracking-widest"
          error={error?.message}
        />
      </div>
      <Button type="submit" variant={variant} loading={actionStatus === "loading"} disabled={code.length !== 6}>
        {submitLabel}
      </Button>
    </form>
  );
}

export default function MfaSettings() {
  const dispatch = useAppDispatch();
  const { enabled, loadStatus, configured, pendingSetup, recoveryCodes, actionStatus, error } = useAppSelector((s) => s.mfa);

  useEffect(() => {
    dispatch(fetchMfaStatus());
    // Drop the secret and recovery codes from memory when leaving the page.
    return () => {
      dispatch(mfaReset());
    };
  }, [dispatch]);

  const succeed = (message: string) => {
    dispatch(showToast(message, "success"));
    return true;
  };

  let body: React.ReactNode;

  if (loadStatus === "loading" || loadStatus === "idle") {
    body = (
      <div className="flex justify-center py-10 text-stone-400">
        <Spinner />
      </div>
    );
  } else if (loadStatus === "failed") {
    body = (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-red-600">{error?.message ?? "Could not load two-factor status."}</p>
        <Button variant="secondary" size="sm" onClick={() => dispatch(fetchMfaStatus())}>
          Try again
        </Button>
      </div>
    );
  } else if (enabled) {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          Two-factor authentication is on. To turn it off, enter a current code from your authenticator app.
        </p>
        <CodeForm
          submitLabel="Turn off"
          variant="danger"
          onSubmit={async (code) => {
            const r = await dispatch(disableMfa(code));
            return disableMfa.fulfilled.match(r) && succeed("Two-factor authentication turned off.");
          }}
        />
      </div>
    );
  } else if (pendingSetup) {
    body = (
      <div className="space-y-5">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
          <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).</li>
          <li>Scan the QR code, or enter the key manually.</li>
          <li>Enter the 6-digit code the app shows to finish.</li>
        </ol>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Image
            src={pendingSetup.qrCodeDataUrl}
            alt="QR code for your authenticator app"
            width={176}
            height={176}
            unoptimized
            className="rounded-lg border border-stone-200"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Manual entry key</p>
            <code className="mt-1 block rounded-lg bg-stone-100 px-3 py-2 font-mono text-sm break-all text-stone-900 select-all">
              {pendingSetup.secret}
            </code>
          </div>
        </div>
        <CodeForm
          submitLabel="Verify and turn on"
          onSubmit={async (code) => {
            const r = await dispatch(confirmMfa(code));
            return confirmMfa.fulfilled.match(r);
          }}
        />
        <Button variant="ghost" size="sm" onClick={() => dispatch(mfaSetupCancelled())}>
          Cancel
        </Button>
      </div>
    );
  } else if (configured) {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          An authenticator app is already linked to this account. Enter a code from it to turn two-factor back on.
        </p>
        <CodeForm
          submitLabel="Turn on"
          onSubmit={async (code) => {
            const r = await dispatch(enableMfa(code));
            return enableMfa.fulfilled.match(r) && succeed("Two-factor authentication turned on.");
          }}
        />
      </div>
    );
  } else {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          Protect this account with a code from your phone in addition to your password.
        </p>
        {error && <p className="text-sm text-red-600">{error.message}</p>}
        <Button
          loading={actionStatus === "loading"}
          onClick={() => {
            dispatch(mfaErrorCleared());
            dispatch(startMfaSetup());
          }}
        >
          Set up two-factor authentication
        </Button>
      </div>
    );
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Two-factor authentication"
          description="Require a code from an authenticator app when signing in."
          action={enabled !== null && <Badge tone={enabled ? "success" : "neutral"}>{enabled ? "On" : "Off"}</Badge>}
        />
        <div className="px-5 py-5">{body}</div>
      </Card>
      {recoveryCodes && <RecoveryCodesModal codes={recoveryCodes} />}
    </>
  );
}
