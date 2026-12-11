import { addDays, startOfDay } from "@/lib/utils/dates";

/** "Good morning" / "Good afternoon" / "Good evening" by local hour. */
export function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** "Today 3:00 PM", "Tomorrow 11:30 AM", else "Fri 12 Dec, 3:00 PM" (local time). */
export function bookingTimeLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const day = startOfDay(d).getTime();
  if (day === startOfDay(now).getTime()) return `Today ${time(d)}`;
  if (day === addDays(startOfDay(now), 1).getTime()) return `Tomorrow ${time(d)}`;
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${time(d)}`;
}

/** "just now", "12 min ago", "3h ago", "2 days ago". */
export function ageLabel(iso: string, now: Date): string {
  const ms = now.getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return "just now";
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
