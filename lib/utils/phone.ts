/**
 * The backend uses the phone number as the customer's key and does NOT
 * normalize it, so "0300-1234567" and "03001234567" would be two customers.
 * Every phone typed by a user goes through normalizePhone before it is sent
 * (customers, orders, bookings, search). Phones read from the API are used as is.
 */

export const PHONE_MIN_DIGITS = 8;
export const PHONE_MAX_DIGITS = 20;

export const normalizePhone = (value: string) => value.replace(/\D/g, "");

export const isValidPhone = (normalized: string) =>
  normalized.length >= PHONE_MIN_DIGITS && normalized.length <= PHONE_MAX_DIGITS;

/** Validation message for a raw phone input, or undefined when it is valid. */
export function phoneError(raw: string): string | undefined {
  const digits = normalizePhone(raw);
  if (!digits) return "Phone number is required.";
  if (digits.length < PHONE_MIN_DIGITS) return `Phone number must have at least ${PHONE_MIN_DIGITS} digits.`;
  if (digits.length > PHONE_MAX_DIGITS) return `Phone number can have at most ${PHONE_MAX_DIGITS} digits.`;
  return undefined;
}

/** True when the text looks like a phone search ("0300", "0300-12", "+92 300") rather than a name. */
export const looksLikePhone = (value: string) => /^[\d\s()+\-]+$/.test(value.trim());
