"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils/format";
import { buildSeries, formatCompact, formatMoney, SERIES, type SeriesBucket } from "../incomeUtils";
import type { IncomeReport } from "../types";
import { EXPENSE_COLOR, SERIES_COLORS } from "./seriesColors";

const HEIGHT = 240;
const M = { top: 12, right: 8, bottom: 26, left: 52 };
const GAP = 2;

/** Round step (1, 2, 2.5, 5 × 10ⁿ) giving about 4 gridlines. */
function niceStep(max: number) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10;
  return step * pow;
}

/** A bar with only its top corners rounded (the data end); the baseline stays square. */
function topRoundedBar(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function bucketLabel(b: SeriesBucket, unit: "day" | "week") {
  if (unit === "day") return b.start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${dayLabel(b.start)} – ${dayLabel(b.end)}`;
}

export default function IncomeChart({ report, start, end }: { report: IncomeReport; start: Date; end: Date }) {
  const { buckets, unit } = useMemo(() => buildSeries(report, start, end), [report, start, end]);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const max = Math.max(0, ...buckets.map((b) => Math.max(b.income, b.expenses)));
  const empty = max === 0;

  const toggle = (
    <div role="tablist" aria-label="Chart view" className="inline-flex rounded-lg bg-stone-100 p-1">
      {(["chart", "table"] as const).map((v) => (
        <button
          key={v}
          role="tab"
          aria-selected={view === v}
          onClick={() => setView(v)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors",
            view === v ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
          )}
        >
          {v}
        </button>
      ))}
    </div>
  );

  return (
    <Card className="min-w-0">
      <CardHeader
        title={unit === "day" ? "Income vs expenses by day" : "Income vs expenses by week"}
        description={unit === "week" ? "Long range: grouped into Monday–Sunday weeks." : "Local days. Hover a day for details."}
        action={toggle}
      />
      {empty ? (
        <EmptyState title="Nothing recorded in this range" description="No income or expenses fall between these dates." />
      ) : view === "table" ? (
        <SeriesTable buckets={buckets} unit={unit} />
      ) : (
        <div className="p-5">
          <Legend />
          <div ref={boxRef} className="relative mt-3" style={{ height: HEIGHT }}>
            {width > 0 && (
              <Plot buckets={buckets} unit={unit} width={width} max={max} hover={hover} onHover={setHover} />
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-600">
      {SERIES.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: SERIES_COLORS[s.key] }} aria-hidden />
          {s.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: EXPENSE_COLOR }} aria-hidden />
        Expenses
      </li>
    </ul>
  );
}

function Plot({
  buckets,
  unit,
  width,
  max,
  hover,
  onHover,
}: {
  buckets: SeriesBucket[];
  unit: "day" | "week";
  width: number;
  max: number;
  hover: number | null;
  onHover: (i: number | null) => void;
}) {
  const plotW = Math.max(1, width - M.left - M.right);
  const plotH = HEIGHT - M.top - M.bottom;
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => M.top + plotH - (v / top) * plotH;

  const slot = plotW / buckets.length;
  const pairW = Math.min(slot * 0.72, 30);
  const barW = Math.max(1, (pairW - GAP) / 2);
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(1, Math.floor(plotW / 60))));

  const hovered = hover !== null ? buckets[hover] : null;
  const tipLeft = hover !== null ? Math.min(Math.max(M.left + slot * (hover + 0.5), 110), width - 110) : 0;

  return (
    <>
      <svg width={width} height={HEIGHT} className="block" role="img" aria-label="Income and expenses chart">
        {/* Grid + y axis */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#a8a29e" : "#e7e5e4"} strokeWidth={1} />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone-500 text-[11px] tabular-nums">
              {formatCompact(t)}
            </text>
          </g>
        ))}

        {buckets.map((b, i) => {
          const x0 = M.left + slot * i + (slot - pairW) / 2;
          // Income stack, bottom-up in fixed series order; 2px surface gap between segments.
          const parts = SERIES.map((s) => ({ key: s.key, value: b[s.key] })).filter((p) => p.value > 0);
          let cursor = y(0);
          const segments = parts.map((p, idx) => {
            const h = Math.max(1, (p.value / top) * plotH);
            const isTop = idx === parts.length - 1;
            const drawH = isTop ? h : Math.max(1, h - GAP);
            // Non-top segments give up their top 2px to the gap; their base stays on the one below.
            const seg = { key: p.key, x: x0, h: drawH, yTop: cursor - drawH, isTop };
            cursor -= h;
            return seg;
          });
          const expH = b.expenses > 0 ? Math.max(1, (b.expenses / top) * plotH) : 0;
          return (
            <g key={b.key}>
              {hover === i && <rect x={M.left + slot * i} y={M.top} width={slot} height={plotH} fill="#f5f5f4" />}
              {segments.map((s) =>
                s.isTop ? (
                  <path key={s.key} d={topRoundedBar(s.x, s.yTop, barW, s.h, 4)} fill={SERIES_COLORS[s.key]} />
                ) : (
                  <rect key={s.key} x={s.x} y={s.yTop} width={barW} height={s.h} fill={SERIES_COLORS[s.key]} />
                ),
              )}
              {expH > 0 && <path d={topRoundedBar(x0 + barW + GAP, y(0) - expH, barW, expH, 4)} fill={EXPENSE_COLOR} />}
              {i % labelEvery === 0 && (
                <text x={M.left + slot * (i + 0.5)} y={HEIGHT - 6} textAnchor="middle" className="fill-stone-500 text-[11px]">
                  {dayLabel(b.start)}
                </text>
              )}
              {/* Hit target: the whole column, bigger than the bars. */}
              <rect
                x={M.left + slot * i}
                y={M.top}
                width={slot}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${bucketLabel(b, unit)}: income ${formatMoney(b.income)}, expenses ${formatMoney(b.expenses)}`}
                onMouseEnter={() => onHover(i)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(i)}
                onBlur={() => onHover(null)}
                className="outline-none"
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-52 -translate-x-1/2 rounded-lg border border-stone-200 bg-white p-3 text-xs shadow-lg"
          style={{ left: tipLeft }}
        >
          <p className="mb-2 font-medium text-stone-900">{bucketLabel(hovered, unit)}</p>
          <dl className="space-y-1">
            {SERIES.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <span className="size-2 rounded-sm" style={{ background: SERIES_COLORS[s.key] }} aria-hidden />
                <dt className="flex-1 text-stone-600">{s.label}</dt>
                <dd className="tabular-nums text-stone-900">{formatMoney(hovered[s.key])}</dd>
              </div>
            ))}
            <div className="flex items-center gap-2 border-t border-stone-100 pt-1">
              <dt className="flex-1 font-medium text-stone-700">Income</dt>
              <dd className="font-medium tabular-nums text-stone-900">{formatMoney(hovered.income)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-sm" style={{ background: EXPENSE_COLOR }} aria-hidden />
              <dt className="flex-1 text-stone-600">Expenses</dt>
              <dd className="tabular-nums text-stone-900">{formatMoney(hovered.expenses)}</dd>
            </div>
            <div className="flex items-center gap-2 border-t border-stone-100 pt-1">
              <dt className="flex-1 font-medium text-stone-700">Net</dt>
              <dd className={cn("font-medium tabular-nums", hovered.income - hovered.expenses < 0 ? "text-red-700" : "text-emerald-700")}>
                {formatMoney(hovered.income - hovered.expenses)}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </>
  );
}

function SeriesTable({ buckets, unit }: { buckets: SeriesBucket[]; unit: "day" | "week" }) {
  const th = "sticky top-0 z-10 bg-stone-50/95 px-3 py-2.5 text-xs font-medium tracking-wide text-stone-500 uppercase shadow-[inset_0_-1px_0_var(--color-stone-200)]";
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(th, "text-left")}>{unit === "day" ? "Day" : "Week"}</th>
            {SERIES.map((s) => (
              <th key={s.key} scope="col" className={cn(th, "text-right")}>{s.label}</th>
            ))}
            <th scope="col" className={cn(th, "text-right")}>Expenses</th>
            <th scope="col" className={cn(th, "text-right")}>Net</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.key}>
              <td className="border-b border-stone-100 px-3 py-2 whitespace-nowrap text-stone-800">{bucketLabel(b, unit)}</td>
              {SERIES.map((s) => (
                <td key={s.key} className="border-b border-stone-100 px-3 py-2 text-right tabular-nums text-stone-700">
                  {b[s.key] ? formatMoney(b[s.key]) : "—"}
                </td>
              ))}
              <td className="border-b border-stone-100 px-3 py-2 text-right tabular-nums text-stone-700">
                {b.expenses ? formatMoney(b.expenses) : "—"}
              </td>
              <td
                className={cn(
                  "border-b border-stone-100 px-3 py-2 text-right font-medium tabular-nums",
                  b.income - b.expenses < 0 ? "text-red-700" : "text-stone-900",
                )}
              >
                {formatMoney(b.income - b.expenses)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
