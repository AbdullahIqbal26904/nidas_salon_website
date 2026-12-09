"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { SearchIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { loadServiceCategories, loadServices, selectCatalog } from "@/features/catalog/catalogSlice";
import type { Service } from "@/features/catalog/types";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

interface ServiceMultiSelectProps {
  selectedIds: string[];
  onToggle: (service: Service) => void;
  /** Hidden from the list (e.g. services already in the deal). */
  excludeIds?: string[];
  listClassName?: string;
}

/** Searchable, category-filtered checklist of ACTIVE services with prices. */
export default function ServiceMultiSelect({ selectedIds, onToggle, excludeIds = [], listClassName }: ServiceMultiSelectProps) {
  const dispatch = useAppDispatch();
  const { services, categories } = useAppSelector(selectCatalog);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(loadServices());
    dispatch(loadServiceCategories());
  }, [dispatch]);

  const q = search.trim().toLowerCase();
  const rows = services.items.filter(
    (s) =>
      !excludeIds.includes(s.id) &&
      (!categoryId || s.category_id === categoryId) &&
      (!q || s.name.toLowerCase().includes(q) || s.category?.name.toLowerCase().includes(q)),
  );

  return (
    <div className="flex flex-col gap-2">
      <label className="relative">
        <span className="sr-only">Search services</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search services…"
          className="h-9 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
        />
      </label>
      {categories.items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[{ id: null, name: "All" }, ...categories.items].map((c) => (
            <button
              key={c.id ?? "all"}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                categoryId === c.id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-stone-400",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      <div className={cn("overflow-y-auto rounded-lg border border-stone-200", listClassName ?? "max-h-64")}>
        {services.status === "failed" ? (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-stone-600">
            {services.error?.message}
            <Button size="sm" variant="secondary" onClick={() => dispatch(loadServices({ force: true }))}>
              Try again
            </Button>
          </div>
        ) : services.status !== "succeeded" && services.items.length === 0 ? (
          <div className="flex justify-center p-6 text-stone-400">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-stone-500">No services match.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <li key={s.id}>
                  <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-stone-50", checked && "bg-stone-50")}>
                    <input type="checkbox" checked={checked} onChange={() => onToggle(s)} className="size-4 accent-stone-900" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-stone-900">{s.name}</span>
                      {s.category && <span className="block text-xs text-stone-500">{s.category.name}</span>}
                    </span>
                    <span className="text-stone-700 tabular-nums">{formatCurrency(s.price)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
