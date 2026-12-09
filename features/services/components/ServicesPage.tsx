"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, CheckIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { cn, formatCurrency, formatDate } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import {
  fetchCategories,
  fetchServices,
  reactivateService,
  selectServicesState,
  serviceFiltersChanged,
  serviceFiltersReset,
  servicePageChanged,
  serviceTabChanged,
} from "../servicesSlice";
import { priceRangeFilters } from "../serviceUtils";
import type { Service, ServicesTab } from "../types";
import CategoriesManager from "./CategoriesManager";
import { DeactivateServiceDialog, DeleteServiceDialog } from "./ServiceDialogs";
import ServiceFormModal from "./ServiceFormModal";
import ServiceThumb from "./ServiceThumb";

type Dialog = { type: "create" } | { type: "edit" | "deactivate" | "delete"; service: Service } | null;

const TABS: { value: ServicesTab; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "deactivated", label: "Deactivated" },
];

const priceInput =
  "h-10 w-24 rounded-lg border border-stone-300 bg-white px-2.5 text-sm tabular-nums placeholder:text-stone-400 focus:border-stone-500 focus:outline-none";

export default function ServicesPage() {
  const dispatch = useAppDispatch();
  const { query, list, categories, busyIds } = useAppSelector(selectServicesState);
  const [dialog, setDialog] = useState<Dialog>(null);
  // Opens on top of any dialog (e.g. from the service form, which keeps what was typed).
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const [search, setSearch] = useState(query.search);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [minPrice, setMinPrice] = useState(query.minPrice);
  const [maxPrice, setMaxPrice] = useState(query.maxPrice);
  const debouncedMin = useDebouncedValue(minPrice, 400);
  const debouncedMax = useDebouncedValue(maxPrice, 400);
  const priceError = priceRangeFilters(minPrice, maxPrice).error;

  useEffect(() => {
    if (debouncedSearch !== search) return;
    if (debouncedSearch !== query.search) dispatch(serviceFiltersChanged({ search: debouncedSearch }));
  }, [debouncedSearch, search, query.search, dispatch]);

  useEffect(() => {
    if (debouncedMin !== minPrice || debouncedMax !== maxPrice) return;
    if (debouncedMin !== query.minPrice || debouncedMax !== query.maxPrice) {
      dispatch(serviceFiltersChanged({ minPrice: debouncedMin, maxPrice: debouncedMax }));
    }
  }, [debouncedMin, debouncedMax, minPrice, maxPrice, query.minPrice, query.maxPrice, dispatch]);

  useEffect(() => {
    dispatch(fetchServices());
  }, [query, list.version, dispatch]);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  async function reactivate(service: Service) {
    const result = await dispatch(reactivateService(service.id));
    if (reactivateService.fulfilled.match(result)) dispatch(showToast(`“${service.name}” reactivated.`, "success"));
    else if (result.payload) dispatch(showToast(result.payload.message, "error"));
  }

  const deactivatedTab = query.tab === "deactivated";
  const filtered = !!(query.search || query.categoryId || query.minPrice || query.maxPrice);

  const columns: Column<Service>[] = [
    {
      key: "service",
      header: "Service",
      render: (s) => (
        <div className="flex items-center gap-3">
          <ServiceThumb url={s.image_url} name={s.name} />
          <div className="min-w-0">
            <p className={cn("font-medium", deactivatedTab ? "text-stone-500" : "text-stone-900")}>{s.name}</p>
            {s.description && <p className="max-w-md truncate text-xs text-stone-500" title={s.description}>{s.description}</p>}
          </div>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (s) => <span className="text-stone-600">{s.category?.name ?? "—"}</span> },
    {
      key: "price",
      header: "Price",
      align: "right",
      className: "whitespace-nowrap",
      render: (s) => <span className="font-medium text-stone-900 tabular-nums">{formatCurrency(s.price)}</span>,
    },
    {
      key: "updated",
      header: "Updated",
      className: "hidden lg:table-cell whitespace-nowrap",
      render: (s) => <span className="text-stone-500">{formatDate(s.updated_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-36",
      render: (s) => {
        // Disabled while a request runs: DELETE twice would deactivate AND then permanently delete.
        const busy = busyIds.includes(s.id);
        return (
          <div className="flex justify-end gap-2">
            <IconButton label="Edit service" icon={<PencilIcon />} disabled={busy} onClick={() => setDialog({ type: "edit", service: s })} />
            {deactivatedTab ? (
              <>
                <IconButton label="Reactivate" tone="success" icon={<CheckIcon />} disabled={busy} onClick={() => reactivate(s)} />
                <IconButton
                  label="Delete permanently"
                  tone="danger"
                  icon={<TrashIcon />}
                  disabled={busy}
                  onClick={() => setDialog({ type: "delete", service: s })}
                />
              </>
            ) : (
              <IconButton
                label="Deactivate"
                tone="danger"
                icon={<BanIcon />}
                disabled={busy}
                onClick={() => setDialog({ type: "deactivate", service: s })}
              />
            )}
          </div>
        );
      },
    },
  ];

  const total = list.pagination?.total;
  const closeDialog = () => setDialog(null);

  return (
    <>
      <PageHeader
        title="Services"
        description="What the salon offers, with prices."
        actions={
          <>
            <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
              Manage categories
            </Button>
            <Button onClick={() => setDialog({ type: "create" })} disabled={categories.status === "succeeded" && categories.items.length === 0}>
              <PlusIcon />
              Add service
            </Button>
          </>
        }
      />

      {categories.status === "succeeded" && categories.items.length === 0 && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Every service needs a category. Create one first.
          <Button size="sm" onClick={() => setCategoriesOpen(true)}>
            Create a category
          </Button>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-start gap-3 border-b border-stone-200 p-4">
          <div role="tablist" aria-label="Service status" className="inline-flex rounded-lg bg-stone-100 p-1">
            {TABS.map((t) => (
              <button
                key={t.value}
                role="tab"
                aria-selected={query.tab === t.value}
                onClick={() => dispatch(serviceTabChanged(t.value))}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  query.tab === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="relative min-w-56 flex-1 sm:max-w-xs">
            <span className="sr-only">Search services</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, description or category…"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </label>
          <div className="w-44">
            <Select
              aria-label="Filter by category"
              placeholder="All categories"
              options={categories.items.map((c) => ({ value: c.id, label: c.name }))}
              value={query.categoryId ?? ""}
              onChange={(e) => dispatch(serviceFiltersChanged({ categoryId: e.target.value || undefined }))}
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                inputMode="decimal"
                aria-label="Minimum price"
                placeholder="Min Rs"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className={priceInput}
              />
              <span className="text-stone-400">–</span>
              <input
                type="number"
                min={0}
                inputMode="decimal"
                aria-label="Maximum price"
                placeholder="Max Rs"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className={priceInput}
              />
            </div>
            {priceError && <p className="mt-1 text-xs text-red-600">{priceError}</p>}
          </div>
          {filtered && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearch("");
                setMinPrice("");
                setMaxPrice("");
                dispatch(serviceFiltersReset());
              }}
            >
              Reset
            </Button>
          )}
        </div>

        {deactivatedTab && (
          <p className="border-b border-stone-200 bg-stone-50/60 px-4 py-2.5 text-xs text-stone-500">
            Deactivated services can&apos;t be sold. Reactivate one to sell it again, or delete it permanently if it was never used.
          </p>
        )}

        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load services"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={() => dispatch(fetchServices())}>
                Try again
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(s) => s.id}
            loading={list.status === "loading" || list.status === "idle"}
            maxHeight="max(18rem, calc(100dvh - 24rem))"
            emptyTitle={filtered ? "No services match" : deactivatedTab ? "No deactivated services" : "No services yet"}
            emptyDescription={
              filtered ? "Try another search or clear the filters." : deactivatedTab ? undefined : "Add the services the salon offers."
            }
          />
        )}

        {list.pagination && list.items.length > 0 && total !== undefined && (
          <Pagination
            page={list.pagination.page}
            limit={list.pagination.limit}
            total={total}
            totalPages={list.pagination.total_pages}
            disabled={list.status === "loading"}
            onPageChange={(p) => dispatch(servicePageChanged(p))}
          />
        )}
      </Card>

      {dialog?.type === "create" && <ServiceFormModal onClose={closeDialog} onManageCategories={() => setCategoriesOpen(true)} />}
      {dialog?.type === "edit" && (
        <ServiceFormModal service={dialog.service} onClose={closeDialog} onManageCategories={() => setCategoriesOpen(true)} />
      )}
      {dialog?.type === "deactivate" && <DeactivateServiceDialog service={dialog.service} onClose={closeDialog} />}
      {dialog?.type === "delete" && <DeleteServiceDialog service={dialog.service} onClose={closeDialog} />}
      {categoriesOpen && <CategoriesManager onClose={() => setCategoriesOpen(false)} />}
    </>
  );
}
