"use client";

import { useCallback, useEffect } from "react";
import { useOwnerPasswordIdleLock } from "@/features/income/useOwnerPasswordIdleLock";
import { cn } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { sidebarCollapsedSet, toggleSidebar } from "@/store/slices/uiSlice";
import { SIDEBAR_COOKIE } from "./navigation";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

const DESKTOP = "(min-width: 1024px)";

/**
 * Dashboard frame. On desktop the sidebar collapses to an icon rail (remembered
 * in a cookie so the server renders the right width with no flicker); on mobile
 * the same toggle opens the drawer.
 */
export default function DashboardShell({ initialCollapsed, children }: { initialCollapsed: boolean; children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((s) => s.ui.sidebarCollapsed);
  const collapsed = stored ?? initialCollapsed;
  useOwnerPasswordIdleLock();

  const setCollapsed = useCallback(
    (value: boolean) => {
      dispatch(sidebarCollapsedSet(value));
      document.cookie = `${SIDEBAR_COOKIE}=${value ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    },
    [dispatch],
  );

  const toggle = useCallback(() => {
    if (window.matchMedia(DESKTOP).matches) setCollapsed(!collapsed);
    else dispatch(toggleSidebar());
  }, [collapsed, dispatch, setCollapsed]);

  // Ctrl/⌘ + \ toggles the sidebar (doesn't clash with browser or text-editing shortcuts).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return (
    <div className="min-h-screen bg-stone-50">
      <Sidebar collapsed={collapsed} />
      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        <Topbar collapsed={collapsed} onToggleSidebar={toggle} />
        <main className="px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
