"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils/format";
import { toDayString } from "@/lib/utils/dates";
import {
  LARGE_RANGE_DAYS,
  rangeDayCount,
  REPORT_PRESETS,
  resolveReportRange,
  type ReportPreset,
  type ReportRange,
} from "@/lib/utils/reportRange";

interface ReportRangeFilterProps {
  value: ReportRange;
  onChange: (range: ReportRange) => void;
  /** Disables Apply while a request runs. */
  loading?: boolean;
  /** Server validation messages for the custom range. */
  errors?: Partial<Record<"start_date" | "end_date", string>>;
  /** Shown when a drafted custom range is longer than LARGE_RANGE_DAYS. */
  largeRangeNote?: string;
  /** Which presets to offer (default: all). "custom" is always kept. */
  presets?: ReportPreset[];
  /** Longest custom range the API accepts, in days. */
  maxDays?: number;
}

const dateInput =
  "h-9 rounded-lg border bg-white px-2.5 text-sm text-stone-900 focus:ring-2 focus:ring-stone-900/15 focus:outline-none";

/**
 * Today / This week / This month / Last month apply at once; Custom range is
 * drafted and sent with Apply. Values are local days; build the request with
 * toReportQuery (sends +05:00 datetimes).
 */
export default function ReportRangeFilter({
  value,
  onChange,
  loading,
  errors = {},
  largeRangeNote = "Long ranges can take a while to load.",
  presets,
  maxDays,
}: ReportRangeFilterProps) {
  const options = presets ? REPORT_PRESETS.filter((p) => p.value === "custom" || presets.includes(p.value)) : REPORT_PRESETS;
  const [customOpen, setCustomOpen] = useState(value.preset === "custom");
  const [draft, setDraft] = useState(() => {
    const resolved = resolveReportRange(value);
    return {
      from: value.from ?? (resolved ? toDayString(resolved.start) : ""),
      to: value.to ?? (resolved ? toDayString(resolved.end) : ""),
    };
  });

  const ordered = !!draft.from && !!draft.to && draft.from <= draft.to;
  const draftDays = ordered ? rangeDayCount({ preset: "custom", ...draft }) : 0;
  const tooLong = !!maxDays && draftDays > maxDays;
  const draftValid = ordered && !tooLong;
  const draftApplied = value.preset === "custom" && value.from === draft.from && value.to === draft.to;

  function choose(preset: ReportPreset) {
    if (preset === "custom") {
      // Start the custom range from whatever is showing now.
      const resolved = resolveReportRange(value);
      if (resolved && value.preset !== "custom") setDraft({ from: toDayString(resolved.start), to: toDayString(resolved.end) });
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    if (preset !== value.preset) onChange({ preset });
  }

  function apply(e: React.FormEvent) {
    e.preventDefault();
    if (draftValid) onChange({ preset: "custom", from: draft.from, to: draft.to });
  }

  const active: ReportPreset = customOpen ? "custom" : value.preset;
  const serverError = errors.start_date ?? errors.end_date;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Date range" className="flex flex-wrap gap-1.5">
          {options.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={active === p.value}
              onClick={() => choose(p.value)}
              className={cn(
                "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
                active === p.value
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-200 bg-white text-stone-600 hover:border-stone-400 hover:text-stone-900",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {customOpen && (
          <form onSubmit={apply} className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Start date"
              aria-invalid={!!errors.start_date}
              className={cn(dateInput, errors.start_date ? "border-red-500" : "border-stone-300 focus:border-stone-500")}
              value={draft.from}
              max={draft.to || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            />
            <span className="text-sm text-stone-400">to</span>
            <input
              type="date"
              aria-label="End date"
              aria-invalid={!!errors.end_date}
              className={cn(dateInput, errors.end_date ? "border-red-500" : "border-stone-300 focus:border-stone-500")}
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            />
            <Button type="submit" size="sm" className="h-9" disabled={!draftValid || loading || draftApplied}>
              Apply
            </Button>
          </form>
        )}
      </div>

      {customOpen && tooLong && <p className="text-xs text-red-600">Choose at most {maxDays} days.</p>}
      {customOpen && draft.from && draft.to && !ordered && (
        <p className="text-xs text-red-600">The end date must be on or after the start date.</p>
      )}
      {serverError && <p className="text-xs text-red-600">{serverError}</p>}
      {customOpen && !tooLong && draftDays > LARGE_RANGE_DAYS && (
        <p className="text-xs text-amber-700">
          That&apos;s {draftDays} days. {largeRangeNote}
        </p>
      )}
    </div>
  );
}
