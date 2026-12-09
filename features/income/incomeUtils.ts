import { addDays, endOfDay, startOfDay, startOfWeek, toDayString } from "@/lib/utils/dates";
import type { ApiError } from "@/types/api";
import type { IncomeReport, OrderIncomeRow, PaymentMethod } from "./types";

// ---- Date range (shared with Expenses: lib/utils/reportRange.ts) -------------

export {
  REPORT_PRESETS as INCOME_PRESETS,
  DEFAULT_REPORT_RANGE as DEFAULT_INCOME_RANGE,
  LARGE_RANGE_DAYS,
  resolveReportRange as resolveIncomeRange,
  toReportQuery as toIncomeQuery,
  rangeDayCount,
  describeReportRange as describeIncomeRange,
} from "@/lib/utils/reportRange";
export type { ReportPreset as IncomePreset, ReportRange as IncomeRange } from "@/lib/utils/reportRange";

// ---- Errors ------------------------------------------------------------------

export type IncomeErrorKind =
  | "password_required"
  | "password_invalid"
  | "session"
  | "forbidden"
  | "not_configured"
  | "validation"
  | "other";

export function classifyIncomeError(error: ApiError): IncomeErrorKind {
  const message = error.message ?? "";
  switch (error.status) {
    case 401:
      if (/invalid owner password/i.test(message)) return "password_invalid";
      if (/owner password/i.test(message)) return "password_required";
      return "session";
    case 403:
      return "forbidden";
    case 400:
      return "validation";
    case 500:
      return /not configured/i.test(message) ? "not_configured" : "other";
    default:
      return "other";
  }
}

// ---- Money -------------------------------------------------------------------

/** Sums money in whole paisa so 0.1 + 0.2 style drift never shows in a subtotal. */
export function sumMoney<T>(rows: readonly T[], get: (row: T) => number): number {
  return rows.reduce((cents, row) => cents + Math.round((Number(get(row)) || 0) * 100), 0) / 100;
}

export const moneyEquals = (a: number, b: number) => Math.abs(Math.round(a * 100) - Math.round(b * 100)) <= 1;

// ---- Payment methods ---------------------------------------------------------

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "jazzcash", label: "JazzCash" },
];

export const paymentLabel = (method: string) => PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;

export function paymentBreakdown(orders: readonly OrderIncomeRow[]) {
  return PAYMENT_METHODS.map((m) => {
    const rows = orders.filter((o) => o.payment_method === m.value);
    return { ...m, count: rows.length, amount: sumMoney(rows, (r) => r.income_amount) };
  });
}

// ---- Daily series (chart) ----------------------------------------------------

export const SERIES = [
  { key: "orders", label: "Orders" },
  { key: "advances", label: "Booking advances" },
  { key: "completions", label: "Booking completions" },
  { key: "retail", label: "Retail sales" },
] as const;

export type IncomeSeriesKey = (typeof SERIES)[number]["key"];

export interface SeriesBucket {
  /** Local day (or Monday of the week) as "YYYY-MM-DD". */
  key: string;
  start: Date;
  end: Date;
  orders: number;
  advances: number;
  completions: number;
  retail: number;
  income: number;
  expenses: number;
}

/** Ranges longer than this are grouped by week so bars stay readable. */
export const DAILY_BUCKET_LIMIT = 62;

/**
 * Groups audit rows by LOCAL day (or week for long ranges), using the same
 * timestamp the server used to place each row in the range. Every bucket in
 * the range is present, including empty ones.
 */
export function buildSeries(report: IncomeReport, start: Date, end: Date): { buckets: SeriesBucket[]; unit: "day" | "week" } {
  const days = Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / 86_400_000) + 1;
  const unit = days > DAILY_BUCKET_LIMIT ? "week" : "day";
  const bucketStart = (d: Date) => (unit === "week" ? startOfWeek(d) : startOfDay(d));

  const buckets = new Map<string, SeriesBucket>();
  for (let d = bucketStart(start); d <= end; d = addDays(d, unit === "week" ? 7 : 1)) {
    const last = unit === "week" ? endOfDay(addDays(d, 6)) : endOfDay(d);
    buckets.set(toDayString(d), {
      key: toDayString(d),
      start: d < start ? start : d,
      end: last > end ? end : last,
      orders: 0,
      advances: 0,
      completions: 0,
      retail: 0,
      income: 0,
      expenses: 0,
    });
  }

  // Accumulate in paisa, convert at the end.
  const add = (iso: string, field: IncomeSeriesKey | "expenses", amount: number) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return;
    const bucket = buckets.get(toDayString(bucketStart(date)));
    if (bucket) bucket[field] += Math.round((Number(amount) || 0) * 100);
  };
  const { audit } = report;
  audit.orders.forEach((r) => add(r.created_at, "orders", r.income_amount));
  audit.bookings_advance.forEach((r) => add(r.booking_date_time, "advances", r.income_amount));
  audit.bookings_completion.forEach((r) => add(r.service_date_time, "completions", r.income_amount));
  audit.retail_product_sales.forEach((r) => add(r.created_at, "retail", r.income_amount));
  audit.expenses.forEach((r) => add(r.spent_at, "expenses", r.expense_amount));

  const list = [...buckets.values()].map((b) => {
    const out = { ...b };
    for (const k of ["orders", "advances", "completions", "retail", "expenses"] as const) out[k] = b[k] / 100;
    out.income = (b.orders + b.advances + b.completions + b.retail) / 100;
    return out;
  });
  return { buckets: list, unit };
}

// ---- CSV ---------------------------------------------------------------------

/**
 * RFC 4180 CSV. Text cells that a spreadsheet would run as a formula
 * (=, +, -, @, tab, CR) are prefixed with an apostrophe; numbers are left alone.
 */
export function toCsv(header: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const cell = (value: string | number | null | undefined) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") return String(value);
    let text = value;
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  // BOM so Excel opens UTF-8 names correctly.
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// ---- Formatting --------------------------------------------------------------

const money2 = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: process.env.NEXT_PUBLIC_CURRENCY || "PKR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compact = new Intl.NumberFormat("en-PK", { notation: "compact", maximumFractionDigits: 1 });

/** Report money always shows paisa (e.g. Rs 12,345.00) so subtotals reconcile visibly. */
export const formatMoney = (value: number) => money2.format(value);
/** Axis labels: "1.2M", "45K". */
export const formatCompact = (value: number) => compact.format(value);
