import { mapCartErrors } from "@/features/catalog/lineErrors";
import { fieldError } from "@/lib/api/errors";
import type { ApiError } from "@/types/api";

export interface BookingFieldErrors {
  advance?: string;
  service?: string;
  booked?: string;
  notes?: string;
  phone?: string;
}

const FORM_FIELDS = ["advance_payment", "service_date_time", "booking_date_time", "notes", "phone_number"];

/** Zod's message for a missing/invalid date is unhelpful; replace it. */
const friendlyDate = (message?: string) =>
  message && /expected date|invalid date/i.test(message) ? "Please pick a valid date and time." : message;

/** Errors for the booking's own fields (validation paths and the known business messages). */
export function bookingFieldErrors(error: ApiError | null): BookingFieldErrors {
  if (!error) return {};
  const fields: BookingFieldErrors = {
    advance: fieldError(error, "advance_payment"),
    service: friendlyDate(fieldError(error, "service_date_time")),
    booked: friendlyDate(fieldError(error, "booking_date_time")),
    notes: fieldError(error, "notes"),
    phone: fieldError(error, "phone_number"),
  };
  if (/advance_payment cannot be greater than final_total/i.test(error.message)) {
    fields.advance = "The advance can't be more than the booking total.";
  }
  if (/service_date_time must be on or after booking_date_time/i.test(error.message)) {
    fields.service = "The appointment must be on or after the booking time.";
  }
  return fields;
}

/** Field errors + per-line errors + a banner message for everything else. */
export function mapBookingErrors(error: ApiError | null, lines: { key: string; item_id: string; name: string }[]) {
  // Business messages that belong to a field are shown there only, not in the banner.
  const isFieldBusinessError = !!error && /advance_payment cannot be greater|service_date_time must be on or after/i.test(error.message);
  const mapped = mapCartErrors(isFieldBusinessError ? null : error, lines, FORM_FIELDS);
  return { fields: bookingFieldErrors(error), lines: mapped.lines, general: mapped.general };
}
