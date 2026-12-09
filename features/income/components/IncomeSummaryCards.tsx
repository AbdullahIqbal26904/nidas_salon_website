"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { InfoIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils/format";
import { formatMoney, type IncomeSeriesKey } from "../incomeUtils";
import type { IncomeReport } from "../types";
import { SERIES_COLORS } from "./seriesColors";

/** What each figure means, from the backend handoff. Used as tooltips and in "How is this calculated?". */
const SOURCES: {
  key: IncomeSeriesKey;
  label: string;
  amount: (r: IncomeReport) => number;
  count: (r: IncomeReport) => number;
  noun: [string, string];
  help: string;
}[] = [
  {
    key: "orders",
    label: "Orders",
    amount: (r) => r.summary.orders_income,
    count: (r) => r.source_record_counts.orders,
    noun: ["order", "orders"],
    help: "Full total of completed orders created in the range, including retail products sold inside an order. Pending and cancelled orders are left out.",
  },
  {
    key: "advances",
    label: "Booking advances",
    amount: (r) => r.summary.bookings_advance_income,
    count: (r) => r.source_record_counts.bookings_advance,
    noun: ["booking", "bookings"],
    help: "Advances on scheduled or completed bookings, counted when the booking was made. Cancelled bookings are left out.",
  },
  {
    key: "completions",
    label: "Booking completions",
    amount: (r) => r.summary.bookings_completion_income,
    count: (r) => r.source_record_counts.bookings_completion,
    noun: ["booking", "bookings"],
    help: "The rest of each completed booking (final amount minus advance), counted on the service date. Zero amounts are left out.",
  },
  {
    key: "retail",
    label: "Retail sales",
    amount: (r) => r.summary.retail_product_sales_income,
    count: (r) => r.source_record_counts.retail_product_sales,
    noun: ["sale", "sales"],
    help: "Counter sales recorded as manual stock-outs on the Products page, valued at quantity × selling price. Products sold through orders are already in Orders.",
  },
];

const plural = (n: number, [one, many]: [string, string]) => `${n.toLocaleString("en-PK")} ${n === 1 ? one : many}`;

export default function IncomeSummaryCards({ report, loading }: { report: IncomeReport; loading: boolean }) {
  const [explainOpen, setExplainOpen] = useState(false);
  const { summary, source_record_counts: counts } = report;
  const negative = summary.net_income < 0;

  return (
    <div className={cn("space-y-4 transition-opacity", loading && "opacity-60")}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-stone-500">Total income</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">{formatMoney(summary.total_income)}</p>
          <p className="mt-1 text-xs text-stone-500">From 4 sources</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-stone-500">Total expenses</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">{formatMoney(summary.total_expenses)}</p>
          <p className="mt-1 text-xs text-stone-500">{plural(counts.expenses, ["expense entry", "expense entries"])}</p>
        </Card>
        <Card className={cn("p-5", negative ? "border-red-200 bg-red-50/60" : "border-emerald-200 bg-emerald-50/60")}>
          <p className="text-sm text-stone-600">Net income</p>
          <p className={cn("mt-2 text-2xl font-semibold tabular-nums", negative ? "text-red-700" : "text-emerald-700")}>
            {formatMoney(summary.net_income)}
          </p>
          <p className={cn("mt-1 text-xs font-medium", negative ? "text-red-700" : "text-emerald-700")}>
            {negative ? "▼ Loss: expenses exceed income" : "▲ Income minus expenses"}
          </p>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {SOURCES.map((s) => (
          <Card key={s.key} className="px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: SERIES_COLORS[s.key] }} aria-hidden />
              <p className="flex-1 truncate text-sm text-stone-600">{s.label}</p>
              <span className="text-stone-400" title={s.help}>
                <InfoIcon className="size-4" />
                <span className="sr-only">{s.help}</span>
              </span>
            </div>
            <p className="mt-1.5 text-lg font-semibold tabular-nums text-stone-900">{formatMoney(s.amount(report))}</p>
            <p className="text-xs text-stone-500">{plural(s.count(report), s.noun)}</p>
          </Card>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setExplainOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 underline-offset-4 hover:text-stone-900 hover:underline"
      >
        <InfoIcon className="size-4" /> How is this calculated?
      </button>

      <Modal open={explainOpen} onClose={() => setExplainOpen(false)} title="How income is calculated">
        <div className="space-y-4 text-sm text-stone-600">
          <ul className="space-y-3">
            {SOURCES.map((s) => (
              <li key={s.key} className="flex gap-3">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-sm" style={{ background: SERIES_COLORS[s.key] }} aria-hidden />
                <span>
                  <span className="font-medium text-stone-900">{s.label}.</span> {s.help}
                </span>
              </li>
            ))}
            <li className="flex gap-3">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-sm bg-stone-500" aria-hidden />
              <span>
                <span className="font-medium text-stone-900">Expenses.</span> Manual expense entries, by the date spent.
              </span>
            </li>
          </ul>
          <p>
            A booking&apos;s advance and its remainder can fall in different periods. That&apos;s intended: income is counted when the
            cash comes in.
          </p>
          {report.sources_used.length > 0 && (
            <div className="rounded-lg bg-stone-50 p-3">
              <p className="mb-2 text-xs font-medium tracking-wide text-stone-500 uppercase">From the server</p>
              <ul className="list-disc space-y-1 pl-4">
                {report.sources_used.map((s) => (
                  <li key={s.key}>{s.description}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
