"use client";

import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { OWNER_PASSWORD_IDLE_MS, ownerPasswordCleared } from "./incomeSlice";

/**
 * Forgets the owner password after 10 minutes without Income activity, even
 * if the user has moved to another page. Mounted once in the dashboard shell.
 */
export function useOwnerPasswordIdleLock() {
  const dispatch = useAppDispatch();
  const hasPassword = useAppSelector((s) => !!s.income.ownerPassword);
  const lastActivityAt = useAppSelector((s) => s.income.lastActivityAt);

  useEffect(() => {
    if (!hasPassword || lastActivityAt === null) return;
    const lock = () => dispatch(ownerPasswordCleared("Locked after 10 minutes of inactivity. Enter the owner password again."));
    const ms = lastActivityAt + OWNER_PASSWORD_IDLE_MS - Date.now();
    if (ms <= 0) {
      lock();
      return;
    }
    const id = setTimeout(lock, ms);
    return () => clearTimeout(id);
  }, [hasPassword, lastActivityAt, dispatch]);
}
