"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { PlusIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { cn, formatCurrency } from "@/lib/utils/format";
import { isValidPhone, normalizePhone } from "@/lib/utils/phone";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  BOOKING_VIEWS,
  bookingFiltersChanged,
  bookingFiltersReset,
  bookingPageChanged,
  bookingViewChanged,
  fetchBookings,
  selectBookingsList,
  selectBookingsQuery,
  sortForView,
} from "../bookingsSlice";
import { BOOKING_STATUSES, NEW_BOOKING_PATH } from "../constants";
import type { BookingStatus } from "../types";
import BookingsTable from "./BookingsTable";

const EMPTY_TEXT: Record<string, string> = {
  upcoming: "No upcoming appointments.",
  overdue: "Nothing overdue. Every past appointment was completed or cancelled.",
  today: "No appointments today.",
  week: "No appointments this week.",
  all: "No bookings yet.",
};

export default function BookingsPage() {
  const dispatch = useAppDispatch();
  const query = useAppSelector(selectBookingsQuery);
  const list = useAppSelector(selectBookingsList);

  const [phoneInput, setPhoneInput] = useState(query.phone ?? "");
  const debouncedPhone = useDebouncedValue(phoneInput, 350);
  const digits = normalizePhone(debouncedPhone);
  const phone = isValidPhone(digits) ? digits : undefined;

  useEffect(() => {
    if (debouncedPhone !== phoneInput) return; // wait for the debounce (so Reset is not undone)
    if (phone !== query.phone) dispatch(bookingFiltersChanged({ phone }));
  }, [debouncedPhone, phoneInput, phone, query.phone, dispatch]);

  useEffect(() => {
    dispatch(fetchBookings());
  }, [query, list.version, dispatch]);

  const rows = useMemo(() => sortForView(list.items, query.view), [list.items, query.view]);
  const multiPage = (list.pagination?.total_pages ?? 1) > 1;
  const isDefault = query.view === "all" && !query.status && !query.phone;
  const due = rows.filter((b) => b.status === "scheduled").reduce((sum, b) => sum + b.remaining_amount, 0);
  const total = list.pagination?.total_count;

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Appointments with advance payments."
        actions={
          <Link
            href={NEW_BOOKING_PATH}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-800"
          >
            <PlusIcon />
            New booking
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
          <div role="tablist" aria-label="View" className="inline-flex rounded-lg bg-stone-100 p-1">
            {BOOKING_VIEWS.map((v) => (
              <button
                key={v.value}
                role="tab"
                aria-selected={query.view === v.value}
                onClick={() => dispatch(bookingViewChanged(v.value))}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  query.view === v.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                  v.value === "overdue" && query.view !== v.value && "hover:text-red-700",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="w-40">
            <Select
              aria-label="Filter by status"
              placeholder="All statuses"
              options={BOOKING_STATUSES}
              value={query.status ?? ""}
              onChange={(e) => dispatch(bookingFiltersChanged({ status: (e.target.value || undefined) as BookingStatus | undefined }))}
            />
          </div>
          <div className="w-60">
            <input
              type="search"
              inputMode="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="Customer phone (full number)"
              aria-label="Filter by customer phone"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </div>
          {!isDefault && (
            <Button
              variant="ghost"
              onClick={() => {
                setPhoneInput("");
                dispatch(bookingFiltersReset());
              }}
            >
              Reset
            </Button>
          )}
          {normalizePhone(phoneInput).length > 0 && !isValidPhone(normalizePhone(phoneInput)) && (
            <p className="w-full text-xs text-stone-500">Enter the full phone number (8–20 digits) to filter.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/60 px-4 py-2.5 text-sm text-stone-600">
          <p>
            {total !== undefined ? (
              <>
                <span className="font-medium text-stone-900 tabular-nums">{total}</span> {total === 1 ? "booking" : "bookings"}
              </>
            ) : (
              "Bookings"
            )}
            {multiPage && <span className="text-stone-400"> · sorted by appointment within this page</span>}
          </p>
          {list.status === "succeeded" && due > 0 && (
            <p>
              Still to collect <span className="font-semibold text-amber-700 tabular-nums">{formatCurrency(due)}</span>
              {multiPage && <span className="text-stone-400"> · this page</span>}
            </p>
          )}
        </div>

        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load bookings"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={() => dispatch(fetchBookings())}>
                Try again
              </Button>
            }
          />
        ) : (
          <BookingsTable
            bookings={rows}
            loading={list.status === "loading" || list.status === "idle"}
            maxHeight="max(18rem, calc(100dvh - 24rem))"
            emptyTitle="No bookings found"
            emptyDescription={query.status || query.phone ? "Try another status or clear the filters." : EMPTY_TEXT[query.view]}
          />
        )}

        {list.pagination && multiPage && list.items.length > 0 && (
          <Pagination
            page={list.pagination.page}
            limit={list.pagination.limit}
            total={list.pagination.total_count}
            totalPages={list.pagination.total_pages}
            disabled={list.status === "loading"}
            onPageChange={(p) => dispatch(bookingPageChanged(p))}
          />
        )}
      </Card>
    </>
  );
}
