"use client";

import { cn } from "@/lib/utils/format";
import { DATE_PRESETS, toDayString, type DatePreset, type DateRange } from "@/lib/utils/dates";

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

const dateInput =
  "h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-sm text-stone-900 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none";

/** Preset chips (Today, Yesterday, …) plus an optional custom from/to range. */
export default function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const today = toDayString(new Date());

  function select(preset: DatePreset) {
    if (preset === "custom") onChange({ preset, from: value.from ?? today, to: value.to ?? today });
    else onChange({ preset });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="Date range" className="flex flex-wrap gap-1.5">
        {DATE_PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            role="radio"
            aria-checked={value.preset === p.value}
            onClick={() => select(p.value)}
            className={cn(
              "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
              value.preset === p.value
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-200 bg-white text-stone-600 hover:border-stone-400 hover:text-stone-900",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === "custom" && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            className={dateInput}
            value={value.from ?? ""}
            max={value.to || today}
            onChange={(e) => {
              const from = e.target.value || undefined;
              // Keep the range valid: the API rejects to_date < from_date.
              const to = from && value.to && value.to < from ? from : value.to;
              onChange({ preset: "custom", from, to });
            }}
          />
          <span className="text-sm text-stone-400">to</span>
          <input
            type="date"
            aria-label="To date"
            className={dateInput}
            value={value.to ?? ""}
            min={value.from}
            max={today}
            onChange={(e) => {
              const to = e.target.value || undefined;
              const from = to && value.from && value.from > to ? to : value.from;
              onChange({ preset: "custom", from, to });
            }}
          />
        </div>
      )}
    </div>
  );
}
