"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { selectIsOwner } from "@/features/auth/authSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { closeSidebar } from "@/store/slices/uiSlice";
import { cn } from "@/lib/utils/format";
import { navigation, type NavItem } from "./navigation";

/**
 * `collapsed` applies on desktop only (icon rail); the mobile drawer always
 * shows labels.
 */
export default function Sidebar({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const open = useAppSelector((s) => s.ui.sidebarOpen);
  const isOwner = useAppSelector(selectIsOwner);
  const dispatch = useAppDispatch();

  const matches = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  // Only the most specific match is active (so /orders/new highlights "New order", not also "Orders").
  const activeHref = navigation
    .flatMap((section) => section.items)
    .filter(matches)
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const isActive = (item: NavItem) => item.href === activeHref;

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-stone-950/40 lg:hidden" onClick={() => dispatch(closeSidebar())} aria-hidden />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-stone-950 text-stone-300 transition-[transform,width] duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
          collapsed && "lg:w-16",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b border-stone-800 px-5", collapsed && "lg:justify-center lg:px-0")}>
          <Image src="/logo.png" alt="Nida's Salon" width={32} height={32} className="shrink-0 rounded" />
          <div className={cn("min-w-0 leading-tight", collapsed && "lg:hidden")}>
            <p className="truncate text-sm font-semibold text-white">Nida&apos;s Salon</p>
            <p className="text-xs text-stone-500">Point of Sale</p>
          </div>
        </div>
        <nav className={cn("flex-1 space-y-6 overflow-x-hidden overflow-y-auto p-3", collapsed && "lg:space-y-3 lg:px-2")} aria-label="Main">
          {navigation.map((section, i) => {
            const items = section.items.filter((item) => !item.ownerOnly || isOwner);
            if (items.length === 0) return null;
            return (
              <div key={section.title ?? i}>
                {section.title && (
                  <p
                    className={cn(
                      "mb-2 px-3 text-xs font-medium tracking-wider whitespace-nowrap text-stone-500 uppercase",
                      collapsed && "lg:sr-only",
                    )}
                  >
                    {section.title}
                  </p>
                )}
                {/* In the rail, a thin rule replaces the section title. */}
                {collapsed && i > 0 && <div className="mx-2 mb-3 hidden border-t border-stone-800 lg:block" aria-hidden />}
                <div className="space-y-1">
                  {items.map((item) => {
                    const active = isActive(item);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => dispatch(closeSidebar())}
                        aria-current={active ? "page" : undefined}
                        // Native tooltip for the icon-only rail (CSS tooltips would be clipped by the scroll area).
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                          collapsed && "lg:justify-center lg:px-0",
                          active ? "bg-stone-800 text-white" : "hover:bg-stone-900 hover:text-white",
                        )}
                      >
                        <Icon className="size-[18px] shrink-0" />
                        <span className={cn("truncate whitespace-nowrap", collapsed && "lg:sr-only")}>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
