import type { ApiError } from "@/types/api";

interface LineRef {
  key: string;
  item_id: string;
  name: string;
}

export interface CartErrorMap {
  /** Error per cart line key. */
  lines: Record<string, string>;
  /** Message for the banner (null when every problem is shown on a line or field). */
  general: string | null;
}

const FIELD_LABELS: Record<string, string> = {
  quantity: "Quantity",
  final_price: "Price",
  discount_reason: "Reason",
  price_adjustment_reason: "Reason",
  item_id: "Item",
  item_type: "Item",
};

/**
 * Points API errors at the cart lines they are about, using:
 *  - validation paths like `items.2.discount_reason` (index = cart line order),
 *  - item ids listed in "do not exist or are inactive: <ids>",
 *  - names in "Insufficient stock for product '<name>'", "Deal '<name>' is not currently valid",
 *    "Override price cannot be greater than catalog price for <name>",
 *    "final_price must be greater than 0 for <name>".
 * Shared by the order cart and the booking cart.
 *
 * `fieldsShownElsewhere`: non-item fields the caller shows next to their own
 * inputs (e.g. advance_payment), so they are left out of `general`.
 */
export function mapCartErrors(error: ApiError | null, lines: LineRef[], fieldsShownElsewhere: string[] = []): CartErrorMap {
  const result: CartErrorMap = { lines: {}, general: null };
  if (!error) return result;

  const otherMessages: string[] = [];
  for (const [field, messages] of Object.entries(error.errors ?? {})) {
    const match = /^items\.(\d+)(?:\.(\w+))?/.exec(field);
    const line = match ? lines[Number(match[1])] : undefined;
    if (line) {
      const label = match?.[2] ? FIELD_LABELS[match[2]] : undefined;
      result.lines[line.key] ??= label ? `${label}: ${messages[0]}` : messages[0];
    } else if (!fieldsShownElsewhere.includes(field)) {
      otherMessages.push(messages[0]);
    }
  }

  const message = error.message;
  const unavailable = /do not exist|are inactive|are deleted|not retail items/i.test(message);
  for (const line of lines) {
    if (unavailable && message.includes(line.item_id)) {
      result.lines[line.key] ??= "No longer available. Remove this item.";
    }
  }

  const name =
    /product '([^']+)'/i.exec(message)?.[1] ??
    /Deal '([^']+)'/i.exec(message)?.[1] ??
    /catalog price for (.+)$/i.exec(message)?.[1]?.trim() ??
    /greater than 0 for (.+)$/i.exec(message)?.[1]?.trim();
  if (name) {
    for (const line of lines) if (line.name === name) result.lines[line.key] ??= message;
  }

  const handledOnLines = Object.keys(result.lines).length > 0;
  if (unavailable && handledOnLines) result.general = "Some items are no longer available. Remove them to continue.";
  else if (message === "Validation failed" && Object.keys(error.errors ?? {}).length > 0)
    result.general = otherMessages.length ? otherMessages.join(" ") : null;
  else if (!name || !handledOnLines) result.general = message;
  return result;
}
