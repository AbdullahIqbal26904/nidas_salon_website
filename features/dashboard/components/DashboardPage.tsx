"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ReportRangeFilter from "@/components/ui/ReportRangeFilter";
import Spinner from "@/components/ui/Spinner";
import { selectAdmin } from "@/features/auth/authSlice";
import { bookingFiltersReset, bookingViewChanged } from "@/features/bookings/bookingsSlice";
import { BOOKINGS_PATH, bookingPath } from "@/features/bookings/constants";
import { orderFiltersChanged, orderFiltersReset } from "@/features/orders/ordersSlice";
import { ORDERS_PATH, orderPath } from "@/features/orders/constants";
import { formatQty, productPath, PRODUCTS_PATH } from "@/features/products/productUtils";
import { useNow } from "@/lib/hooks/useNow";
import { parseDay } from "@/lib/utils/dates";
import { cn, formatCurrency } from "@/lib/utils/format";
import { describeReportRange, REPORT_PRESETS } from "@/lib/utils/reportRange";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  DASHBOARD_MAX_DAYS,
  DASHBOARD_POLL_MS,
  DASHBOARD_PRESETS,
  dashboardRangeChanged,
  fetchDashboard,
  rangeKey,
  selectDashboard,
} from "../dashboardSlice";
import { ageLabel, bookingTimeLabel, greeting } from "../dashboardUtils";
import type { Dashboard } from "../types";

/** Refetch on returning to the tab when the data is older than this. */
const FOCUS_STALE_MS = 15_000;

export default function DashboardPage() {
  const dispatch = useAppDispatch();
  const admin = useAppSelector(selectAdmin);
  const { range, data, dataRangeKey, status, error, rangeErrors, fetchedAt } = useAppSelector(selectDashboard);
  const nowMs = useNow(30_000);
  const now = new Date(nowMs);

  // One effect owns every fetch: range change, 60 s poll, tab focus. Each aborts the previous one.
  const [tick, setTick] = useState(0);
  const key = rangeKey(range);
  useEffect(() => {
    const request = dispatch(fetchDashboard());
    return () => request.abort();
  }, [key, tick, dispatch]);

  const fetchedAtRef = useRef(fetchedAt);
  useEffect(() => {
    fetchedAtRef.current = fetchedAt;
  }, [fetchedAt]);
  useEffect(() => {
    // Poll only while the tab is visible; catch up when it comes back.
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setTick((t) => t + 1);
    }, DASHBOARD_POLL_MS);
    const onReturn = () => {
      const last = fetchedAtRef.current;
      if (document.visibilityState === "visible" && (!last || Date.now() - last > FOCUS_STALE_MS)) setTick((t) => t + 1);
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, []);

  const loading = status === "loading";
  const switching = !!data && dataRangeKey !== key;
  const rangeLabel =
    range.preset === "custom" ? describeReportRange(range, now) : (REPORT_PRESETS.find((p) => p.value === range.preset)?.label ?? "");
  const todayDate = (data?.today && parseDay(data.today)) || now;
  const firstName = admin?.name?.trim().split(/\s+/)[0];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            {greeting(now)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-stone-500">
            {todayDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            {loading && data && <Spinner />}
          </p>
        </div>
        <ReportRangeFilter
          value={range}
          onChange={(r) => dispatch(dashboardRangeChanged(r))}
          loading={loading}
          errors={rangeErrors}
          presets={DASHBOARD_PRESETS}
          maxDays={DASHBOARD_MAX_DAYS}
        />
      </div>

      {error && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>
            {data ? "Couldn't refresh. Showing the last numbers. " : ""}
            {error.message}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setTick((t) => t + 1)}>
            Try again
          </Button>
        </div>
      )}

      {!data ? (
        status === "failed" ? null : (
          <Card className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-stone-500">
            <Spinner />
            Loading dashboard…
          </Card>
        )
      ) : (
        <div className="space-y-6">
          {/* Range-based blocks dim while a new range loads. */}
          <div className={cn("space-y-6 transition-opacity", switching && "opacity-50")}>
            {data.sales && <SalesSection sales={data.sales} rangeLabel={rangeLabel} />}
            <KpiCards data={data} rangeLabel={rangeLabel} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <UpcomingBookings data={data} now={now} />
            <PendingOrders data={data} now={now} />
            <LowStock data={data} />
          </div>
        </div>
      )}
    </>
  );
}

// ---- Owner-only sales ------------------------------------------------------------

const PAYMENT_LABELS: [keyof NonNullable<Dashboard["sales"]>["orders_by_payment_method"], string][] = [
  ["cash", "Cash"],
  ["card", "Card"],
  ["easypaisa", "Easypaisa"],
  ["jazzcash", "JazzCash"],
];

function SalesSection({ sales, rangeLabel }: { sales: NonNullable<Dashboard["sales"]>; rangeLabel: string }) {
  const parts = [
    { label: "Orders", ...sales.orders, noun: ["order", "orders"] },
    { label: "Booking advances", ...sales.booking_advances, noun: ["booking", "bookings"] },
    { label: "Booking completions", ...sales.booking_completions, noun: ["booking", "bookings"] },
    { label: "Counter sales", ...sales.counter_sales, noun: ["sale", "sales"] },
  ];
  const paymentTotal = PAYMENT_LABELS.reduce((s, [k]) => s + sales.orders_by_payment_method[k], 0);

  return (
    <Card className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
      <div>
        <p className="text-sm text-stone-500">Sales · {rangeLabel}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-stone-900">{formatCurrency(sales.total)}</p>
        <Link
          href="/dashboard/income"
          className="mt-3 inline-block text-sm font-medium text-stone-600 underline-offset-4 hover:text-stone-900 hover:underline"
        >
          View income &amp; expenses →
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
        {parts.map((p) => (
          <div key={p.label}>
            <dt className="text-xs text-stone-500">{p.label}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-stone-900">{formatCurrency(p.amount)}</dd>
            <dd className="text-xs text-stone-500 tabular-nums">
              {p.count} {p.count === 1 ? p.noun[0] : p.noun[1]}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-2 text-xs text-stone-500">Order payments</p>
        <ul className="space-y-2">
          {PAYMENT_LABELS.map(([k, label]) => {
            const amount = sales.orders_by_payment_method[k];
            const share = paymentTotal > 0 ? amount / paymentTotal : 0;
            return (
              <li key={k}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-stone-700">{label}</span>
                  <span className="tabular-nums text-stone-900">{formatCurrency(amount)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <div className="h-full rounded-full bg-stone-700" style={{ width: `${share * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

// ---- KPIs --------------------------------------------------------------------------

function Kpi({ label, scope, value, children }: { label: string; scope: string; value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Card className="p-5">
      <p className="flex items-baseline justify-between gap-2 text-sm text-stone-500">
        {label}
        <span className="text-xs text-stone-400">{scope}</span>
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">{value}</p>
      <div className="mt-1 text-xs text-stone-500">{children}</div>
    </Card>
  );
}

function KpiCards({ data, rangeLabel }: { data: Dashboard; rangeLabel: string }) {
  const { orders, bookings, staff } = data;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Orders completed" scope={rangeLabel} value={orders.completed}>
        {orders.total === 0 ? "No orders yet" : `+ ${orders.pending} pending · ${orders.cancelled} cancelled`}
      </Kpi>
      <Kpi label="Bookings" scope={rangeLabel} value={bookings.total}>
        {bookings.total === 0
          ? "No appointments in this range"
          : `${bookings.scheduled} scheduled · ${bookings.completed} completed${bookings.cancelled ? ` · ${bookings.cancelled} cancelled` : ""}`}
      </Kpi>
      <Kpi label="New customers" scope={rangeLabel} value={data.new_customers}>
        {data.new_customers === 0 ? "No new customers yet" : "Added to the customer list"}
      </Kpi>
      <Kpi
        label="Staff present"
        scope="Today"
        value={
          <>
            {staff.present_today}
            <span className="text-base font-normal text-stone-400"> / {staff.active_employees}</span>
          </>
        }
      >
        {staff.active_employees === 0 ? "No active employees" : `${staff.clocked_in_now} still clocked in`}
      </Kpi>
    </div>
  );
}

// ---- Lists ---------------------------------------------------------------------------

function ListCard({
  title,
  scope,
  count,
  shown,
  onViewAll,
  children,
}: {
  title: string;
  scope: string;
  count: number;
  shown: number;
  onViewAll: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            {title} <span className="font-normal text-stone-400 tabular-nums">({count})</span>
          </h2>
          <p className="text-xs text-stone-500">{scope}</p>
        </div>
        {count > shown && (
          <button type="button" onClick={onViewAll} className="text-sm font-medium text-stone-600 hover:text-stone-900 hover:underline">
            View all ({count})
          </button>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </Card>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-stone-500">{children}</p>;
}

function UpcomingBookings({ data, now }: { data: Dashboard; now: Date }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { count, items } = data.upcoming_bookings;
  return (
    <ListCard
      title="Upcoming bookings"
      scope="Scheduled, from now on"
      count={count}
      shown={items.length}
      onViewAll={() => {
        dispatch(bookingFiltersReset());
        dispatch(bookingViewChanged("upcoming"));
        router.push(BOOKINGS_PATH);
      }}
    >
      {items.length === 0 ? (
        <Quiet>No upcoming appointments.</Quiet>
      ) : (
        <ul className="divide-y divide-stone-100">
          {items.map((b) => (
            <li key={b.id}>
              <Link href={bookingPath(b.id)} className="flex items-start gap-3 px-5 py-3 hover:bg-stone-50">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-900">{bookingTimeLabel(b.service_date_time, now)}</p>
                  <p className="truncate text-sm text-stone-700">{b.customer_name || b.customer_phone}</p>
                  <p className="truncate text-xs text-stone-500" title={b.item_names.join(", ")}>
                    {b.item_names.join(", ") || "—"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={cn("text-sm tabular-nums", b.remaining_amount > 0 ? "font-medium text-stone-900" : "text-emerald-700")}>
                    {b.remaining_amount > 0 ? formatCurrency(b.remaining_amount) : "Paid"}
                  </p>
                  {b.remaining_amount > 0 && <p className="text-xs text-stone-500">to collect</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ListCard>
  );
}

function PendingOrders({ data, now }: { data: Dashboard; now: Date }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { count, items } = data.pending_orders;
  return (
    <ListCard
      title="Pending orders"
      scope="All, not just this range"
      count={count}
      shown={items.length}
      onViewAll={() => {
        dispatch(orderFiltersReset());
        dispatch(orderFiltersChanged({ status: "pending", range: { preset: "all" } }));
        router.push(ORDERS_PATH);
      }}
    >
      {items.length === 0 ? (
        <Quiet>No pending orders. Everything&apos;s settled.</Quiet>
      ) : (
        <ul className="divide-y divide-stone-100">
          {items.map((o) => (
            <li key={o.id}>
              <Link href={orderPath(o.id)} className="flex items-start gap-3 px-5 py-3 hover:bg-stone-50">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-medium text-stone-900">{o.billing_number}</p>
                  <p className="truncate text-sm text-stone-700">{o.customer_name || o.customer_phone}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums text-stone-900">{formatCurrency(o.total_amount)}</p>
                  <p className="text-xs text-stone-500">{ageLabel(o.created_at, now)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ListCard>
  );
}

function LowStock({ data }: { data: Dashboard }) {
  const router = useRouter();
  const { count, items } = data.low_stock;
  return (
    <ListCard
      title="Low stock"
      scope="Right now"
      count={count}
      shown={items.length}
      onViewAll={() => router.push(`${PRODUCTS_PATH}?view=low-stock`)}
    >
      {count === 0 ? (
        <Quiet>Stock levels OK.</Quiet>
      ) : (
        <ul className="divide-y divide-stone-100">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={productPath(p.id)} className="flex items-start gap-3 px-5 py-3 hover:bg-stone-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">{p.name}</p>
                  <p className="truncate text-xs text-stone-500">{[p.brand_name, p.sku].filter(Boolean).join(" · ")}</p>
                </div>
                <p className="shrink-0 text-sm tabular-nums">
                  <span className="font-medium text-red-600">{formatQty(p.current_stock)}</span>
                  <span className="text-stone-400"> / {formatQty(p.reorder_level)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ListCard>
  );
}
