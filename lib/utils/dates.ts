/**
 * Local-day helpers. The backend treats a bare `YYYY-MM-DD` as a UTC day, which
 * is wrong for Pakistan (UTC+5), so ranges are built from LOCAL midnight /
 * end-of-day Date objects and sent as ISO strings.
 */

/** "YYYY-MM-DD" for a Date, in local time (value format of <input type="date">). */
export function toDayString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Local Date for a "YYYY-MM-DD" string, or null if invalid. */
export function parseDay(day: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
export const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Monday of the date's week (weeks start on Monday). */
export const startOfWeek = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));
export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

export type DatePreset = "today" | "yesterday" | "week" | "month" | "all" | "custom";

export interface DateRange {
  preset: DatePreset;
  /** Custom range days ("YYYY-MM-DD"); either side may be open. */
  from?: string;
  to?: string;
}

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom" },
];

/**
 * Resolves a range to ISO bounds (with the local offset baked in), evaluated
 * against `now` so "Today" stays correct when the app is left open overnight.
 */
export function resolveDateRange(range: DateRange, now = new Date()): { from_date?: string; to_date?: string } {
  const iso = (from: Date | null, to: Date | null) => ({
    ...(from && { from_date: startOfDay(from).toISOString() }),
    ...(to && { to_date: endOfDay(to).toISOString() }),
  });
  switch (range.preset) {
    case "today":
      return iso(now, now);
    case "yesterday": {
      const y = addDays(now, -1);
      return iso(y, y);
    }
    case "week":
      return iso(startOfWeek(now), now);
    case "month":
      return iso(startOfMonth(now), now);
    case "custom":
      return iso(range.from ? parseDay(range.from) : null, range.to ? parseDay(range.to) : null);
    default:
      return {};
  }
}

/** Short human label for a range, e.g. "Today" or "3 Mar – 9 Mar 2026". */
export function describeDateRange(range: DateRange): string {
  if (range.preset !== "custom") return DATE_PRESETS.find((p) => p.value === range.preset)?.label ?? "";
  const fmt = (day?: string) => {
    const d = day ? parseDay(day) : null;
    return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;
  };
  const from = fmt(range.from);
  const to = fmt(range.to);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  if (from) return `Since ${from}`;
  if (to) return `Until ${to}`;
  return "All time";
}

/** Value for <input type="datetime-local"> ("YYYY-MM-DDTHH:mm", local time). */
export function toLocalInputValue(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${toDayString(date)}T${hh}:${mm}`;
}

/** Parses a datetime-local value as LOCAL time; null when empty or invalid. */
export function fromLocalInputValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "in 3h", "in 2 days", "45 min ago", for appointment lists. */
export function relativeTime(value: string | Date, now = new Date()): string {
  const diff = new Date(value).getTime() - now.getTime();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60_000);
  const hours = Math.round(abs / 3_600_000);
  const days = Math.round(abs / 86_400_000);
  const text = minutes < 60 ? `${minutes} min` : hours < 24 ? `${hours}h` : `${days} ${days === 1 ? "day" : "days"}`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

/**
 * ISO string in LOCAL time with the offset spelled out, e.g.
 * "2026-12-01T00:00:00.000+05:00". Same instant as toISOString(), but readable
 * in logs and explicit about which day the user meant.
 */
export function toOffsetIsoString(date: Date): string {
  const pad = (n: number, len = 2) => String(Math.abs(n)).padStart(len, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  return (
    `${toDayString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}
