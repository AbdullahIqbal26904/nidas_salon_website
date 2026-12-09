/**
 * Report date ranges (Income, Expenses): presets built from LOCAL days and
 * sent as ISO datetimes with the offset spelled out, e.g.
 * 2026-12-01T00:00:00.000+05:00. A bare YYYY-MM-DD would be read as a UTC day.
 */
import { addDays, endOfDay, parseDay, startOfDay, startOfMonth, startOfWeek, toOffsetIsoString } from "./dates";

export type ReportPreset = "today" | "week" | "month" | "last_month" | "custom";

export interface ReportRange {
  preset: ReportPreset;
  /** Custom range days ("YYYY-MM-DD"), both required. */
  from?: string;
  to?: string;
}

export interface ReportQuery {
  start_date: string;
  end_date: string;
}

export const REPORT_PRESETS: { value: ReportPreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "custom", label: "Custom range" },
];

export const DEFAULT_REPORT_RANGE: ReportRange = { preset: "month" };

/** Ranges longer than this get a "this may be slow" note. */
export const LARGE_RANGE_DAYS = 92;

/** Local start/end of the range, evaluated against `now`. Null when a custom range is incomplete or reversed. */
export function resolveReportRange(range: ReportRange, now = new Date()): { start: Date; end: Date } | null {
  switch (range.preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "week":
      return { start: startOfWeek(now), end: endOfDay(addDays(startOfWeek(now), 6)) };
    case "month": {
      const first = startOfMonth(now);
      return { start: first, end: endOfDay(new Date(first.getFullYear(), first.getMonth() + 1, 0)) };
    }
    case "last_month": {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return { start: first, end: endOfDay(new Date(now.getFullYear(), now.getMonth(), 0)) };
    }
    case "custom": {
      const from = range.from ? parseDay(range.from) : null;
      const to = range.to ? parseDay(range.to) : null;
      if (!from || !to || from > to) return null;
      return { start: startOfDay(from), end: endOfDay(to) };
    }
  }
}

export function toReportQuery(range: ReportRange, now = new Date()): ReportQuery | null {
  const resolved = resolveReportRange(range, now);
  if (!resolved) return null;
  return { start_date: toOffsetIsoString(resolved.start), end_date: toOffsetIsoString(resolved.end) };
}

/** Whole local days covered by the range (inclusive). */
export function rangeDayCount(range: ReportRange, now = new Date()): number {
  const resolved = resolveReportRange(range, now);
  if (!resolved) return 0;
  return Math.round((startOfDay(resolved.end).getTime() - resolved.start.getTime()) / 86_400_000) + 1;
}

export function describeReportRange(range: ReportRange, now = new Date()): string {
  const resolved = resolveReportRange(range, now);
  if (!resolved) return "Choose a date range";
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const a = fmt(resolved.start);
  const b = fmt(resolved.end);
  return a === b ? a : `${a} – ${b}`;
}

/** True when an ISO instant falls inside the range's local days. */
export function isInReportRange(iso: string, range: ReportRange, now = new Date()): boolean {
  const resolved = resolveReportRange(range, now);
  const t = new Date(iso).getTime();
  return !!resolved && t >= resolved.start.getTime() && t <= resolved.end.getTime();
}
