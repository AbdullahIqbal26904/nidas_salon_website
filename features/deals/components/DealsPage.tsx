"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { useNow } from "@/lib/hooks/useNow";
import { cn } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { DEAL_STATUSES, dealStatus } from "../dealUtils";
import { dealFiltersChanged, fetchDeals, selectDeals } from "../dealsSlice";
import type { Deal } from "../types";
import { DeactivateDealDialog, useReactivateDeal } from "./DealActions";
import DealCard from "./DealCard";
import DealFormModal from "./DealFormModal";

type Dialog = { type: "create" } | { type: "edit" | "deactivate"; deal: Deal } | null;

export default function DealsPage() {
  const dispatch = useAppDispatch();
  const { list, filters } = useAppSelector(selectDeals);
  const now = useNow(60_000);
  const reactivate = useReactivateDeal();
  const [dialog, setDialog] = useState<Dialog>(null);

  useEffect(() => {
    dispatch(fetchDeals());
  }, [dispatch]);

  // The API has no filters: status and search run here.
  const withStatus = useMemo(() => list.items.map((deal) => ({ deal, status: dealStatus(deal, now) })), [list.items, now]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: withStatus.length };
    for (const { status } of withStatus) c[status] = (c[status] ?? 0) + 1;
    return c;
  }, [withStatus]);
  const q = filters.search.trim().toLowerCase();
  const visible = withStatus.filter(
    ({ deal, status }) =>
      (filters.status === "all" || status === filters.status) &&
      (!q || deal.name.toLowerCase().includes(q) || deal.services.some((s) => s.name.toLowerCase().includes(q))),
  );

  const tabs = [{ value: "all" as const, label: "All" }, ...DEAL_STATUSES];

  let content: React.ReactNode;
  if (list.status === "failed") {
    content = (
      <Card>
        <EmptyState
          title="Couldn't load deals"
          description={list.error?.message}
          action={
            <Button variant="secondary" onClick={() => dispatch(fetchDeals())}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else if (list.status !== "succeeded" && list.items.length === 0) {
    content = (
      <div className="flex justify-center py-20 text-stone-400">
        <Spinner />
      </div>
    );
  } else if (visible.length === 0) {
    content = (
      <Card>
        {list.items.length === 0 ? (
          <EmptyState
            title="No deals yet"
            description="Bundle services at one price to offer in orders and bookings."
            action={<Button onClick={() => setDialog({ type: "create" })}>Create a deal</Button>}
          />
        ) : (
          <EmptyState title="No deals match" description="Try another tab or search." />
        )}
      </Card>
    );
  } else {
    content = (
      <div className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-3", list.status === "loading" && "opacity-60")}>
        {visible.map(({ deal }) => (
          <DealCard
            key={deal.id}
            deal={deal}
            now={now}
            onEdit={() => setDialog({ type: "edit", deal })}
            onDeactivate={() => setDialog({ type: "deactivate", deal })}
            onReactivate={() => reactivate(deal)}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Deals"
        description="Service bundles sold at one price."
        actions={
          <Button onClick={() => setDialog({ type: "create" })}>
            <PlusIcon />
            New deal
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Deal status" className="inline-flex rounded-lg bg-stone-200/60 p-1">
          {tabs.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={filters.status === t.value}
              onClick={() => dispatch(dealFiltersChanged({ status: t.value }))}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                filters.status === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
              )}
            >
              {t.label}
              <span className="text-xs text-stone-400 tabular-nums">{counts[t.value] ?? 0}</span>
            </button>
          ))}
        </div>
        <label className="relative w-full max-w-xs">
          <span className="sr-only">Search deals</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => dispatch(dealFiltersChanged({ search: e.target.value }))}
            placeholder="Search deals or services…"
            className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
          />
        </label>
      </div>

      {content}

      {dialog?.type === "create" && <DealFormModal onClose={() => setDialog(null)} />}
      {dialog?.type === "edit" && <DealFormModal deal={dialog.deal} onClose={() => setDialog(null)} />}
      {dialog?.type === "deactivate" && <DeactivateDealDialog deal={dialog.deal} onClose={() => setDialog(null)} />}
    </>
  );
}
