"use client";

import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/Card";
import Spinner from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/format";
import { formatAmount, type CategoryTotal } from "../expenseUtils";

const SHOWN = 8;

interface CategoryBreakdownCardProps {
  items: CategoryTotal[];
  loading: boolean;
  error?: string | null;
  truncated: boolean;
  selectedId: string;
  onSelect: (categoryId: string) => void;
  /** Owner only: link to the Income page for income vs expenses. */
  showIncomeLink: boolean;
}

/** Spend per category for the whole date range (ignores the category/search filters). Click a row to filter. */
export default function CategoryBreakdownCard({
  items,
  loading,
  error,
  truncated,
  selectedId,
  onSelect,
  showIncomeLink,
}: CategoryBreakdownCardProps) {
  const total = items.reduce((s, i) => s + i.total, 0);
  const shown = items.slice(0, SHOWN);
  const rest = items.slice(SHOWN);
  const restTotal = rest.reduce((s, i) => s + i.total, 0);

  return (
    <Card className="min-w-0">
      <CardHeader title="By category" description="Whole date range" action={loading && items.length > 0 ? <Spinner /> : undefined} />
      <div className="p-5">
        {loading && items.length === 0 ? (
          <div className="flex justify-center py-10 text-stone-400">
            <Spinner />
          </div>
        ) : error ? (
          <p className="py-6 text-center text-sm text-stone-500">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">No expenses in this range.</p>
        ) : (
          <ul className="space-y-1">
            {shown.map((c) => {
              const share = total > 0 ? c.total / total : 0;
              const active = selectedId === c.categoryId;
              return (
                <li key={c.categoryId}>
                  <button
                    type="button"
                    onClick={() => onSelect(active ? "" : c.categoryId)}
                    aria-pressed={active}
                    title={active ? "Show all categories" : `Show only ${c.name}`}
                    className={cn(
                      "w-full rounded-lg px-2 py-2 text-left transition-colors",
                      active ? "bg-stone-100" : "hover:bg-stone-50",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-stone-800">{c.name}</span>
                      <span className="shrink-0 tabular-nums text-stone-900">{formatAmount(c.total)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <div className="h-full rounded-full bg-stone-700" style={{ width: `${share * 100}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-stone-500 tabular-nums">
                      {c.count} {c.count === 1 ? "entry" : "entries"} · {Math.round(share * 100)}%
                    </p>
                  </button>
                </li>
              );
            })}
            {rest.length > 0 && (
              <li className="flex items-baseline justify-between px-2 py-2 text-sm text-stone-500">
                <span>
                  {rest.length} more {rest.length === 1 ? "category" : "categories"}
                </span>
                <span className="tabular-nums">{formatAmount(restTotal)}</span>
              </li>
            )}
          </ul>
        )}
        {truncated && (
          <p className="mt-3 text-xs text-amber-700">Over 2,000 entries: this breakdown covers the newest 2,000 only.</p>
        )}
        {showIncomeLink && (
          <Link
            href="/dashboard/income"
            className="mt-4 inline-block text-sm font-medium text-stone-600 underline-offset-4 hover:text-stone-900 hover:underline"
          >
            See income vs expenses →
          </Link>
        )}
      </div>
    </Card>
  );
}
