import type { BadgeTone } from "@/components/ui/Badge";
import { fieldError } from "@/lib/api/errors";
import { endOfDay, parseDay, startOfDay, toDayString } from "@/lib/utils/dates";
import type { ApiError } from "@/types/api";
import type { Deal, DealStatus } from "./types";

export const DEALS_PATH = "/dashboard/deals";
export const dealPath = (id: string) => `${DEALS_PATH}/${encodeURIComponent(id)}`;

export const DEAL_NAME_MAX = 150;

export const DEAL_STATUSES: { value: DealStatus; label: string; tone: BadgeTone }[] = [
  { value: "active", label: "Active", tone: "success" },
  { value: "scheduled", label: "Scheduled", tone: "info" },
  { value: "expired", label: "Expired", tone: "warning" },
  { value: "inactive", label: "Inactive", tone: "neutral" },
];

/** Mirrors the server's sellability rule (Orders/Bookings reject anything not "active"). */
export function dealStatus(deal: Pick<Deal, "is_active" | "start_date" | "end_date">, now = Date.now()): DealStatus {
  if (!deal.is_active) return "inactive";
  if (deal.start_date && new Date(deal.start_date).getTime() > now) return "scheduled";
  if (deal.end_date && new Date(deal.end_date).getTime() < now) return "expired";
  return "active";
}

export const dealStatusMeta = (status: DealStatus) => DEAL_STATUSES.find((s) => s.value === status)!;

/** A linked service was deactivated: every update fails until it is removed. */
export const hasInactiveService = (deal: Pick<Deal, "services">) => deal.services.some((s) => !s.is_active);

/** Same formula as the server: 100 - price / total * 100, 2 decimals. */
export function dealPricing(servicesTotal: number, dealPrice: number) {
  const discountPct = servicesTotal > 0 ? Number((100 - (dealPrice / servicesTotal) * 100).toFixed(2)) : 0;
  return { servicesTotal, discountPct, savings: Math.round((servicesTotal - dealPrice) * 100) / 100 };
}

export const servicesTotal = (services: { price: number }[]) =>
  Math.round(services.reduce((sum, s) => sum + s.price, 0) * 100) / 100;

/**
 * Date-only values are UTC midnight on the server, so dates are sent as the
 * start / end of the LOCAL day (e.g. 00:00 and 23:59:59.999 PKT) as ISO.
 */
export const startDateToIso = (day: string) => {
  const d = parseDay(day);
  return d ? startOfDay(d).toISOString() : undefined;
};
export const endDateToIso = (day: string) => {
  const d = parseDay(day);
  return d ? endOfDay(d).toISOString() : undefined;
};
/** ISO from the server → "YYYY-MM-DD" in local time, for <input type="date">. */
export const isoToDay = (iso: string | null) => (iso ? toDayString(new Date(iso)) : "");

export function formatDealWindow(deal: Pick<Deal, "start_date" | "end_date">): string {
  const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  if (deal.start_date && deal.end_date) return `${fmt(deal.start_date)} – ${fmt(deal.end_date)}`;
  if (deal.start_date) return `From ${fmt(deal.start_date)}`;
  if (deal.end_date) return `Until ${fmt(deal.end_date)}`;
  return "No end date";
}

export interface DealFormErrors {
  name?: string;
  price?: string;
  services?: string;
  start?: string;
  end?: string;
  /** Service ids the server reported as missing / inactive. */
  badServiceIds: string[];
  general: string | null;
}

const friendlyDate = (message?: string) =>
  message && /expected date|invalid date/i.test(message) ? "Please pick a valid date." : message;

/** Maps API errors onto the deal form. */
export function mapDealErrors(error: ApiError | null): DealFormErrors {
  const result: DealFormErrors = { badServiceIds: [], general: null };
  if (!error) return result;
  result.name = fieldError(error, "name");
  result.price = fieldError(error, "deal_price");
  result.services =
    fieldError(error, "service_ids") ??
    Object.entries(error.errors ?? {}).find(([k]) => k.startsWith("service_ids."))?.[1][0];
  result.start = friendlyDate(fieldError(error, "start_date"));
  result.end = friendlyDate(fieldError(error, "end_date"));

  const message = error.message;
  if (/deal_price cannot be greater than the sum/i.test(message)) {
    result.price = "The deal price can't be more than the services total.";
  } else if (/services do not exist or are inactive/i.test(message)) {
    result.badServiceIds = message.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? [];
    result.services = "Some selected services are inactive or no longer exist. Remove them to save.";
  } else if (message !== "Validation failed" || !(result.name || result.price || result.services || result.start || result.end)) {
    result.general = message;
  }
  return result;
}
