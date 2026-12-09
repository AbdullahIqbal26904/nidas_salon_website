"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import { ArrowUpDownIcon, CheckIcon, DownloadIcon } from "@/components/ui/icons";
import { bookingPath } from "@/features/bookings/constants";
import { customerPath } from "@/features/customers/components/paths";
import { orderPath } from "@/features/orders/constants";
import { cn, formatDateTime } from "@/lib/utils/format";
import { downloadCsv, formatMoney, moneyEquals, paymentLabel, sumMoney, toCsv } from "../incomeUtils";
import type {
  AuditTab,
  BookingAdvanceRow,
  BookingCompletionRow,
  ExpenseRow,
  IncomeReport,
  OrderIncomeRow,
  RetailSaleRow,
} from "../types";

const PAGE_SIZE = 25;

interface AuditColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  /** Makes the column sortable. */
  sort?: (row: T) => string | number;
  /** Value written to the CSV (omit to leave the column out of the export). */
  csv?: (row: T) => string | number | null;
  align?: "left" | "right";
  /** Export-only (e.g. the phone, which the table shows under the name). */
  csvOnly?: boolean;
}

interface TabConfig<T> {
  label: string;
  rowKey: (row: T) => string;
  amount: (row: T) => number;
  summary: (report: IncomeReport) => number;
  summaryLabel: string;
  defaultSort: string;
  columns: AuditColumn<T>[];
  empty: string;
}

/** Excel-friendly local timestamp for exports. */
const csvDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const time = (iso: string) => new Date(iso).getTime() || 0;
const shortId = (id: string) => `#${id.slice(-6).toUpperCase()}`;

function Customer({ name, phone }: { name: string | null; phone: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-stone-900">{name || "Walk-in customer"}</p>
      {phone && (
        <Link href={customerPath(phone)} className="text-xs text-stone-500 hover:text-stone-900 hover:underline">
          {phone}
        </Link>
      )}
    </div>
  );
}

const money = (n: number) => <span className="tabular-nums">{formatMoney(n)}</span>;
const customerColumn = <T extends { customer_name: string | null; customer_phone: string }>(): AuditColumn<T>[] => [
  {
    key: "customer",
    header: "Customer",
    render: (r) => <Customer name={r.customer_name} phone={r.customer_phone} />,
    sort: (r) => (r.customer_name || "").toLowerCase(),
    csv: (r) => r.customer_name,
  },
  { key: "phone", header: "Phone", csvOnly: true, render: () => null, csv: (r) => r.customer_phone },
];

const ORDERS: TabConfig<OrderIncomeRow> = {
  label: "Orders",
  rowKey: (r) => r.order_id,
  amount: (r) => r.income_amount,
  summary: (r) => r.summary.orders_income,
  summaryLabel: "Orders income",
  defaultSort: "date",
  empty: "No completed orders in this range.",
  columns: [
    { key: "date", header: "Date", render: (r) => formatDateTime(r.created_at), sort: (r) => time(r.created_at), csv: (r) => csvDate(r.created_at) },
    {
      key: "order",
      header: "Order",
      render: (r) => (
        <Link href={orderPath(r.order_id)} className="font-medium text-stone-900 hover:underline">
          {shortId(r.order_id)}
        </Link>
      ),
      csv: (r) => r.order_id,
    },
    ...customerColumn<OrderIncomeRow>(),
    {
      key: "payment",
      header: "Payment",
      render: (r) => <Badge>{paymentLabel(r.payment_method)}</Badge>,
      sort: (r) => r.payment_method,
      csv: (r) => paymentLabel(r.payment_method),
    },
    { key: "amount", header: "Amount", align: "right", render: (r) => money(r.income_amount), sort: (r) => r.income_amount, csv: (r) => r.income_amount },
  ],
};

const ADVANCES: TabConfig<BookingAdvanceRow> = {
  label: "Booking advances",
  rowKey: (r) => r.booking_id,
  amount: (r) => r.income_amount,
  summary: (r) => r.summary.bookings_advance_income,
  summaryLabel: "Advance income",
  defaultSort: "booked",
  empty: "No booking advances taken in this range.",
  columns: [
    { key: "booked", header: "Booked on", render: (r) => formatDateTime(r.booking_date_time), sort: (r) => time(r.booking_date_time), csv: (r) => csvDate(r.booking_date_time) },
    {
      key: "booking",
      header: "Booking",
      render: (r) => (
        <div>
          <Link href={bookingPath(r.booking_id)} className="font-medium text-stone-900 hover:underline">
            {shortId(r.booking_id)}
          </Link>
          <p className="text-xs text-stone-500">Service {formatDateTime(r.service_date_time)}</p>
        </div>
      ),
      sort: (r) => time(r.service_date_time),
      csv: (r) => r.booking_id,
    },
    { key: "service", header: "Service date", csvOnly: true, render: () => null, csv: (r) => csvDate(r.service_date_time) },
    ...customerColumn<BookingAdvanceRow>(),
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge tone={r.booking_status === "completed" ? "success" : "info"}>{r.booking_status === "completed" ? "Completed" : "Scheduled"}</Badge>,
      sort: (r) => r.booking_status,
      csv: (r) => r.booking_status,
    },
    { key: "final", header: "Booking total", align: "right", render: (r) => money(r.final_amount), sort: (r) => r.final_amount, csv: (r) => r.final_amount },
    { key: "amount", header: "Advance", align: "right", render: (r) => money(r.income_amount), sort: (r) => r.income_amount, csv: (r) => r.income_amount },
  ],
};

const COMPLETIONS: TabConfig<BookingCompletionRow> = {
  label: "Booking completions",
  rowKey: (r) => r.booking_id,
  amount: (r) => r.income_amount,
  summary: (r) => r.summary.bookings_completion_income,
  summaryLabel: "Completion income",
  defaultSort: "service",
  empty: "No bookings completed in this range.",
  columns: [
    { key: "service", header: "Service date", render: (r) => formatDateTime(r.service_date_time), sort: (r) => time(r.service_date_time), csv: (r) => csvDate(r.service_date_time) },
    {
      key: "booking",
      header: "Booking",
      render: (r) => (
        <div>
          <Link href={bookingPath(r.booking_id)} className="font-medium text-stone-900 hover:underline">
            {shortId(r.booking_id)}
          </Link>
          <p className="text-xs text-stone-500">Booked {formatDateTime(r.booking_date_time)}</p>
        </div>
      ),
      sort: (r) => time(r.booking_date_time),
      csv: (r) => r.booking_id,
    },
    { key: "booked", header: "Booked on", csvOnly: true, render: () => null, csv: (r) => csvDate(r.booking_date_time) },
    ...customerColumn<BookingCompletionRow>(),
    { key: "total", header: "Booking total", align: "right", render: (r) => money(r.total_booking_amount), sort: (r) => r.total_booking_amount, csv: (r) => r.total_booking_amount },
    { key: "advance", header: "Advance earlier", align: "right", render: (r) => money(r.advance_already_recorded), sort: (r) => r.advance_already_recorded, csv: (r) => r.advance_already_recorded },
    { key: "amount", header: "Collected", align: "right", render: (r) => money(r.income_amount), sort: (r) => r.income_amount, csv: (r) => r.income_amount },
  ],
};

const RETAIL: TabConfig<RetailSaleRow> = {
  label: "Retail sales",
  rowKey: (r) => r.stock_movement_id,
  amount: (r) => r.income_amount,
  summary: (r) => r.summary.retail_product_sales_income,
  summaryLabel: "Retail income",
  defaultSort: "date",
  empty: "No counter sales recorded in this range.",
  columns: [
    { key: "date", header: "Date", render: (r) => formatDateTime(r.created_at), sort: (r) => time(r.created_at), csv: (r) => csvDate(r.created_at) },
    {
      key: "product",
      header: "Product",
      render: (r) => (
        <div className="min-w-0" title={r.calculation_note}>
          <p className="truncate text-stone-900">{r.product_name || "Unnamed product"}</p>
          {r.product_sku && <p className="text-xs text-stone-500">SKU {r.product_sku}</p>}
        </div>
      ),
      sort: (r) => (r.product_name || "").toLowerCase(),
      csv: (r) => r.product_name,
    },
    { key: "sku", header: "SKU", csvOnly: true, render: () => null, csv: (r) => r.product_sku },
    {
      key: "note",
      header: "Reference",
      render: (r) => <span className="text-stone-600">{[r.reference, r.reason].filter(Boolean).join(" · ") || "—"}</span>,
      csv: (r) => [r.reference, r.reason].filter(Boolean).join(" · ") || null,
    },
    { key: "qty", header: "Qty", align: "right", render: (r) => <span className="tabular-nums">{r.quantity_sold}</span>, sort: (r) => r.quantity_sold, csv: (r) => r.quantity_sold },
    { key: "unit", header: "Unit price", align: "right", render: (r) => money(r.unit_selling_price), sort: (r) => r.unit_selling_price, csv: (r) => r.unit_selling_price },
    { key: "amount", header: "Amount", align: "right", render: (r) => money(r.income_amount), sort: (r) => r.income_amount, csv: (r) => r.income_amount },
  ],
};

const EXPENSES: TabConfig<ExpenseRow> = {
  label: "Expenses",
  rowKey: (r) => r.expense_id,
  amount: (r) => r.expense_amount,
  summary: (r) => r.summary.total_expenses,
  summaryLabel: "Total expenses",
  defaultSort: "date",
  empty: "No expenses recorded in this range.",
  columns: [
    { key: "date", header: "Spent on", render: (r) => formatDateTime(r.spent_at), sort: (r) => time(r.spent_at), csv: (r) => csvDate(r.spent_at) },
    {
      key: "category",
      header: "Category",
      render: (r) => <Badge>{r.category_name || "Uncategorised"}</Badge>,
      sort: (r) => (r.category_name || "").toLowerCase(),
      csv: (r) => r.category_name,
    },
    { key: "notes", header: "Notes", render: (r) => <span className="text-stone-600">{r.notes || "—"}</span>, csv: (r) => r.notes },
    { key: "amount", header: "Amount", align: "right", render: (r) => money(r.expense_amount), sort: (r) => r.expense_amount, csv: (r) => r.expense_amount },
  ],
};

const TAB_ORDER: AuditTab[] = ["orders", "bookings_advance", "bookings_completion", "retail_product_sales", "expenses"];
const LABELS: Record<AuditTab, string> = {
  orders: ORDERS.label,
  bookings_advance: ADVANCES.label,
  bookings_completion: COMPLETIONS.label,
  retail_product_sales: RETAIL.label,
  expenses: EXPENSES.label,
};

type Sort = { key: string; dir: "asc" | "desc" };

function sortRows<T>(config: TabConfig<T>, rows: T[], sort: Sort): T[] {
  const col = config.columns.find((c) => c.key === sort.key && c.sort);
  if (!col?.sort) return rows;
  const get = col.sort;
  const factor = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * factor;
  });
}

function exportRows<T>(config: TabConfig<T>, rows: T[], filename: string) {
  const cols = config.columns.filter((c) => c.csv);
  downloadCsv(filename, toCsv(cols.map((c) => c.header), rows.map((r) => cols.map((c) => c.csv!(r)))));
}

/** Audit tabs: every record behind the summary, sortable and paged on the client. */
export default function AuditSection({ report, fileLabel }: { report: IncomeReport; fileLabel: string }) {
  const [tab, setTab] = useState<AuditTab>("orders");
  return (
    <Card className="min-w-0">
      {/* Keyed by tab so sort and page reset when switching. */}
      {renderTab(tab, report, fileLabel, setTab)}
    </Card>
  );
}

function renderTab(tab: AuditTab, report: IncomeReport, fileLabel: string, setTab: (t: AuditTab) => void) {
  const nav = <TabList active={tab} report={report} onChange={setTab} />;
  const file = `income-${tab.replace(/_/g, "-")}-${fileLabel}.csv`;
  switch (tab) {
    case "orders":
      return <AuditTable key={tab} nav={nav} config={ORDERS} rows={report.audit.orders} report={report} file={file} />;
    case "bookings_advance":
      return <AuditTable key={tab} nav={nav} config={ADVANCES} rows={report.audit.bookings_advance} report={report} file={file} />;
    case "bookings_completion":
      return <AuditTable key={tab} nav={nav} config={COMPLETIONS} rows={report.audit.bookings_completion} report={report} file={file} />;
    case "retail_product_sales":
      return <AuditTable key={tab} nav={nav} config={RETAIL} rows={report.audit.retail_product_sales} report={report} file={file} />;
    case "expenses":
      return <AuditTable key={tab} nav={nav} config={EXPENSES} rows={report.audit.expenses} report={report} file={file} />;
  }
}

function TabList({ active, report, onChange }: { active: AuditTab; report: IncomeReport; onChange: (t: AuditTab) => void }) {
  return (
    <div role="tablist" aria-label="Audit records" className="flex gap-1 overflow-x-auto">
      {TAB_ORDER.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={active === t}
          onClick={() => onChange(t)}
          className={cn(
            "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors",
            active === t ? "border-stone-900 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900",
          )}
        >
          {LABELS[t]}
          <span className="rounded-full bg-stone-100 px-1.5 text-xs text-stone-500 tabular-nums">{report.audit[t].length}</span>
        </button>
      ))}
    </div>
  );
}

function AuditTable<T>({
  nav,
  config,
  rows,
  report,
  file,
}: {
  nav: React.ReactNode;
  config: TabConfig<T>;
  rows: T[];
  report: IncomeReport;
  file: string;
}) {
  const [sort, setSort] = useState<Sort>({ key: config.defaultSort, dir: "desc" });
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => sortRows(config, rows, sort), [config, rows, sort]);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageRows = sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  // The amount column is last in every config: the subtotal footer relies on it.
  const columns = config.columns.filter((c) => !c.csvOnly);
  const subtotal = sumMoney(rows, config.amount);
  const expected = config.summary(report);
  const matches = moneyEquals(subtotal, expected);

  function toggleSort(key: string) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
    setPage(1);
  }

  const th = "sticky top-0 z-10 bg-stone-50/95 px-4 py-3 text-xs font-medium tracking-wide text-stone-500 uppercase backdrop-blur shadow-[inset_0_-1px_0_var(--color-stone-200)]";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-4">
        {nav}
        <Button variant="secondary" size="sm" disabled={rows.length === 0} onClick={() => exportRows(config, sorted, file)} className="my-2">
          <DownloadIcon /> Export CSV
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={config.empty} />
      ) : (
        <>
          <div className="max-h-[32rem] overflow-auto overscroll-contain">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  {columns.map((c) => {
                    const active = sort.key === c.key;
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                        className={cn(th, c.align === "right" ? "text-right" : "text-left")}
                      >
                        {c.sort ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.key)}
                            className={cn(
                              "inline-flex items-center gap-1 uppercase hover:text-stone-900",
                              active && "text-stone-900",
                            )}
                          >
                            {c.header}
                            {active ? (
                              <span aria-hidden>{sort.dir === "asc" ? "↑" : "↓"}</span>
                            ) : (
                              <ArrowUpDownIcon className="size-3.5 opacity-50" />
                            )}
                          </button>
                        ) : (
                          c.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={config.rowKey(row)} className="hover:bg-stone-50/70">
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className={cn(
                          "border-b border-stone-100 px-4 py-3 text-stone-800",
                          c.align === "right" ? "text-right whitespace-nowrap" : "text-left",
                        )}
                      >
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td
                    colSpan={columns.length - 1}
                    className="sticky bottom-0 bg-stone-50/95 px-4 py-3 text-sm font-medium text-stone-700 shadow-[inset_0_1px_0_var(--color-stone-200)] backdrop-blur"
                  >
                    <span className="inline-flex flex-wrap items-center gap-2">
                      Subtotal of all {rows.length} {rows.length === 1 ? "record" : "records"}
                      {matches ? (
                        <span className="inline-flex items-center gap-1 text-xs font-normal text-emerald-700">
                          <CheckIcon className="size-3.5" /> Matches {config.summaryLabel.toLowerCase()}
                        </span>
                      ) : (
                        <Badge tone="warning">Summary says {formatMoney(expected)}</Badge>
                      )}
                    </span>
                  </td>
                  <td className="sticky bottom-0 bg-stone-50/95 px-4 py-3 text-right font-semibold whitespace-nowrap text-stone-900 tabular-nums shadow-[inset_0_1px_0_var(--color-stone-200)] backdrop-blur">
                    {formatMoney(subtotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {totalPages > 1 && (
            <Pagination page={current} limit={PAGE_SIZE} total={sorted.length} totalPages={totalPages} onPageChange={setPage} />
          )}
        </>
      )}
    </>
  );
}
