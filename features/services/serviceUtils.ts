import { fieldError } from "@/lib/api/errors";
import type { ApiError } from "@/types/api";
import type { ServiceListFilters } from "./types";

export const SERVICE_NAME_MAX = 150;
export const CATEGORY_NAME_MAX = 100;
export const IMAGE_URL_MAX = 500;
export const PRICE_MAX = 99_999_999.99;

/**
 * Normalizes an image URL typed by a user: trims it and adds https:// when the
 * scheme is missing. Returns an error message instead when it isn't a usable
 * absolute http(s) URL.
 */
export function normalizeImageUrl(raw: string): { url: string } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { error: "Enter an image URL." };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { error: "That doesn't look like a valid web address." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return { error: "The URL must start with http:// or https://." };
  if (!parsed.hostname.includes(".")) return { error: "That doesn't look like a valid web address." };
  if (parsed.href.length > IMAGE_URL_MAX) return { error: `The URL can be at most ${IMAGE_URL_MAX} characters.` };
  return { url: parsed.href };
}

/** Price range inputs → filters. Invalid or reversed ranges are not sent (the API would 400). */
export function priceRangeFilters(min: string, max: string): { filters: ServiceListFilters; error?: string } {
  const parse = (v: string) => (v.trim() === "" ? undefined : Number(v));
  const lo = parse(min);
  const hi = parse(max);
  if ((lo !== undefined && (!Number.isFinite(lo) || lo < 0)) || (hi !== undefined && (!Number.isFinite(hi) || hi < 0))) {
    return { filters: {}, error: "Prices must be 0 or more." };
  }
  if (lo !== undefined && hi !== undefined && hi < lo) return { filters: {}, error: "Max price must be at least the min price." };
  return { filters: { ...(lo !== undefined && { min_price: lo }), ...(hi !== undefined && { max_price: hi }) } };
}

export interface ServiceFormErrors {
  name?: string;
  price?: string;
  category?: string;
  image?: string;
  description?: string;
  general: string | null;
}

/** Maps API errors onto the service form (409 name, 404 category, validation fields). */
export function mapServiceErrors(error: ApiError | null): ServiceFormErrors {
  const result: ServiceFormErrors = { general: null };
  if (!error) return result;
  result.name = fieldError(error, "name");
  result.price = fieldError(error, "price");
  result.category = fieldError(error, "category_id");
  result.image = fieldError(error, "image_url");
  result.description = fieldError(error, "description");
  if (/service name already exists/i.test(error.message)) result.name = "A service with this name already exists.";
  else if (/service category not found/i.test(error.message)) result.category = "This category no longer exists. Pick another.";
  else if (error.message !== "Validation failed" || !Object.values(result).some(Boolean)) result.general = error.message;
  return result;
}

/** Maps API errors onto the category form. */
export function mapCategoryErrors(error: ApiError | null): { name?: string; general: string | null } {
  if (!error) return { general: null };
  if (/category name already exists/i.test(error.message)) return { name: "A category with this name already exists.", general: null };
  const name = fieldError(error, "name");
  return { name, general: name && error.message === "Validation failed" ? null : error.message };
}
