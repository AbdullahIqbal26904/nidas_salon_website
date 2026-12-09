"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import { LockIcon } from "@/components/ui/icons";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ownerPasswordEntered } from "../incomeSlice";

/**
 * Asks for the owner password before any income request. There is no verify
 * endpoint: the first report fetch is the check, and a 401 brings this back
 * with "Incorrect owner password."
 */
export default function OwnerPasswordPrompt() {
  const dispatch = useAppDispatch();
  const passwordError = useAppSelector((s) => s.income.passwordError);
  const [password, setPassword] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    dispatch(ownerPasswordEntered(password));
    setPassword("");
  }

  return (
    <div className="flex justify-center py-10">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="mb-5 flex size-11 items-center justify-center rounded-full bg-stone-100 text-stone-700">
          <LockIcon className="size-5" />
        </div>
        <h2 className="text-lg font-semibold text-stone-900">Enter owner password</h2>
        <p className="mt-1 text-sm text-stone-500">
          Income figures need the owner password, which may differ from your login password.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4" autoComplete="off">
          <Input
            label="Owner password"
            type="password"
            name="owner-password"
            // Not a login form: keep password managers from saving or filling it.
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError ?? undefined}
          />
          <Button type="submit" className="w-full" disabled={!password}>
            Unlock income
          </Button>
        </form>
        <p className="mt-4 text-xs text-stone-500">
          Kept in memory only and forgotten when you sign out, reload, or after 10 minutes without using this page.
        </p>
      </Card>
    </div>
  );
}
