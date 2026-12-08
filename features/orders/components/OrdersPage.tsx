"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DateRangeFilter from "@/components/ui/DateRangeFilter";
import EmptyState from "@/components/ui/EmptyState";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { describeDateRange } from "@/lib/utils/dates";
import { cn, formatCurrency } from "@/lib/utils/format";
import { isValidPhone, looksLikePhone, normalizePhone } from "@/lib/utils/phone";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { NEW_ORDER_PATH, ORDER_STATUSES, PAYMENT_METHODS } from "../constants";
import {
  fetchOrders,
  orderFiltersChanged,
  orderFiltersReset,
  orderPageChanged,
  selectOrdersList,
  selectOrdersQuery,
  type OrderSearchMode,
} from "../ordersSlice";
import type { OrderStatus, PaymentMethod } from "../types";
import OrdersTable from "./OrdersTable";

const BILLING_MAX = 32;

/** The validated value to send for a raw search input, or undefined to send nothing. */
function searchValue(mode: OrderSearchMode, raw: string): string | undefined {
  if (mode === "phone") {
    const digits = normalizePhone(raw);
    return isValidPhone(digits) ? digits : undefined;
  }
  return raw.trim().slice(0, BILLING_MAX) || undefined;
}

export default function OrdersPage() {
  const dispatch = useAppDispatch();
  const query = useAppSelector(selectOrdersQuery);
  const list = useAppSelector(selectOrdersList);
  const { search } = query;

  const [input, setInput] = useState(search.value ?? "");
  const debounced = useDebouncedValue(input, 350);

  useEffect(() => {
    // Wait for the debounce to catch up, or a reset would re-apply the old search.
    if (debounced !== input) return;
    const value = searchValue(search.mode, debounced);
    if (value !== search.value) dispatch(orderFiltersChanged({ search: { mode: search.mode, value } }));
  }, [debounced, input, search.mode, search.value, dispatch]);

  useEffect(() => {
    dispatch(fetchOrders());
  }, [query, list.version, dispatch]);

  const setMode = (mode: OrderSearchMode) =>
    dispatch(orderFiltersChanged({ search: { mode, value: searchValue(mode, input) } }));

  const digits = normalizePhone(input);
  const suggestPhone = search.mode === "billing" && looksLikePhone(input) && isValidPhone(digits);
  const phoneIncomplete = search.mode === "phone" && digits.length > 0 && !isValidPhone(digits);

  const narrowed = !!(query.status || query.payment_method || search.value);
  const isDefault = !narrowed && query.range.preset === "today";
  const rangeLabel = describeDateRange(query.range);

  const total = list.pagination?.total_count;
  const multiPage = (list.pagination?.total_pages ?? 1) > 1;
  const showSales = list.status === "succeeded" && list.items.length > 0 && (!query.status || query.status === "completed");
  const completedSales = list.items.filter((o) => o.status === "completed").reduce((sum, o) => sum + o.final_total, 0);

  return (
    <>
      <PageHeader
        title="Orders"
        description="Sales history and receipts."
        actions={
          <Link
            href={NEW_ORDER_PATH}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-800"
          >
            <PlusIcon />
            New order
          </Link>
        }
      />

      <Card>
        <div className="space-y-3 border-b border-stone-200 p-4">
          <DateRangeFilter value={query.range} onChange={(range) => dispatch(orderFiltersChanged({ range }))} />

          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-64 flex-1 flex-col gap-1.5 sm:max-w-md">
              <div className="flex">
                <div role="radiogroup" aria-label="Search by" className="flex shrink-0 rounded-l-lg border border-r-0 border-stone-300 bg-stone-50 p-0.5">
                  {(["billing", "phone"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={search.mode === mode}
                      onClick={() => setMode(mode)}
                      className={cn(
                        "rounded-md px-2.5 text-xs font-medium transition-colors",
                        search.mode === mode ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                      )}
                    >
                      {mode === "billing" ? "Billing #" : "Phone"}
                    </button>
                  ))}
                </div>
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">{search.mode === "billing" ? "Search by billing number" : "Search by customer phone"}</span>
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="search"
                    inputMode={search.mode === "phone" ? "tel" : "text"}
                    value={input}
                    maxLength={search.mode === "billing" ? BILLING_MAX : 30}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={search.mode === "billing" ? "e.g. 0481 or BL-260321-0481" : "Full phone, e.g. 03001234567"}
                    className="h-10 w-full rounded-r-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
                  />
                </label>
              </div>
              {suggestPhone && (
                <p className="text-xs text-stone-500">
                  Looks like a phone number.{" "}
                  <button type="button" onClick={() => setMode("phone")} className="font-medium text-stone-900 underline underline-offset-2">
                    Search by phone
                  </button>
                </p>
              )}
              {phoneIncomplete && <p className="text-xs text-stone-500">Enter the full phone number (8–20 digits).</p>}
            </div>

            <div className="w-40">
              <Select
                aria-label="Filter by status"
                placeholder="All statuses"
                options={ORDER_STATUSES}
                value={query.status ?? ""}
                onChange={(e) => dispatch(orderFiltersChanged({ status: (e.target.value || undefined) as OrderStatus | undefined }))}
              />
            </div>
            <div className="w-40">
              <Select
                aria-label="Filter by payment method"
                placeholder="All payments"
                options={PAYMENT_METHODS}
                value={query.payment_method ?? ""}
                onChange={(e) =>
                  dispatch(orderFiltersChanged({ payment_method: (e.target.value || undefined) as PaymentMethod | undefined }))
                }
              />
            </div>
            {!isDefault && (
              <Button
                variant="ghost"
                onClick={() => {
                  setInput("");
                  dispatch(orderFiltersReset());
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/60 px-4 py-2.5 text-sm">
          <p className="text-stone-600">
            {total !== undefined ? (
              <>
                <span className="font-medium text-stone-900 tabular-nums">{total}</span> {total === 1 ? "order" : "orders"}
              </>
            ) : (
              "Orders"
            )}{" "}
            · {rangeLabel}
            {narrowed && " · filtered"}
          </p>
          {showSales && (
            <p className="text-stone-600">
              Completed sales{" "}
              <span className="font-semibold text-stone-900 tabular-nums">{formatCurrency(completedSales)}</span>
              {multiPage && (
                <span className="text-stone-400" title="The list is paginated; this sums only the orders shown.">
                  {" "}
                  · this page only
                </span>
              )}
            </p>
          )}
        </div>

        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load orders"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={() => dispatch(fetchOrders())}>
                Try again
              </Button>
            }
          />
        ) : (
          <OrdersTable
            orders={list.items}
            loading={list.status === "loading" || list.status === "idle"}
            maxHeight="max(18rem, calc(100dvh - 26rem))"
            emptyTitle="No orders found"
            emptyDescription={`Period: ${rangeLabel}${narrowed ? ", with the current filters" : ""}.`}
          />
        )}

        {list.pagination && list.items.length > 0 && (
          <Pagination
            page={list.pagination.page}
            limit={list.pagination.limit}
            total={list.pagination.total_count}
            totalPages={list.pagination.total_pages}
            disabled={list.status === "loading"}
            onPageChange={(p) => dispatch(orderPageChanged(p))}
          />
        )}
      </Card>
    </>
  );
}
