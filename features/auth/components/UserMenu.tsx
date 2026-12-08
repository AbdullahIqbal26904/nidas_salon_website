"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout, selectAdmin } from "../authSlice";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export default function UserMenu() {
  const admin = useAppSelector(selectAdmin);
  const ending = useAppSelector((s) => s.auth.ending);
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!admin) return null;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-stone-100"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-stone-900 text-xs font-semibold text-white">
          {initials(admin.name)}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-stone-900">{admin.name}</span>
          <span className="block text-xs text-stone-500">{admin.email}</span>
        </span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-lg">
          <Link
            role="menuitem"
            href="/dashboard/settings/security"
            onClick={() => setOpen(false)}
            className="block px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
          >
            Security settings
          </Link>
          <button
            role="menuitem"
            disabled={ending}
            onClick={() => dispatch(logout())}
            className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {ending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
