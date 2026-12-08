"use client";

import { PanelLeftIcon } from "@/components/ui/icons";
import UserMenu from "@/features/auth/components/UserMenu";

interface TopbarProps {
  collapsed: boolean;
  onToggleSidebar: () => void;
}

export default function Topbar({ collapsed, onToggleSidebar }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-stone-200 bg-white/90 px-4 backdrop-blur lg:px-8">
      <button
        onClick={onToggleSidebar}
        aria-label="Toggle sidebar"
        aria-expanded={!collapsed}
        title={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl + \\)`}
        className="-ml-1 rounded-lg p-2 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
      >
        <PanelLeftIcon className="size-5" />
      </button>
      <div className="flex-1" />
      <UserMenu />
    </header>
  );
}
