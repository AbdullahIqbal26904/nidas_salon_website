/**
 * Booking types. Deliberately NOT shared with Orders: bookings use
 * price_adjustment_reason / adjustment_amount / total_adjustment / catalog_total,
 * and adjustments may go up (surcharge) as well as down.
 */

export type BookingStatus = "scheduled" | "completed" | "cancelled";
export type BookingItemType = "service" | "deal" | "product";

// ---- Requests ----

export interface BookingItemInput {
  item_type: BookingItemType;
  item_id: string;
  quantity?: number;
  /** Per-unit price, > 0, higher or lower than catalog. Requires a reason. */
  final_price?: number;
  price_adjustment_reason?: string;
}

export interface PreviewBookingBody {
  items: BookingItemInput[];
  /** >= 0, <= final_total. */
  advance_payment?: number;
}

export interface CreateBookingBody {
  phone_number: string;
  items: BookingItemInput[];
  /** Required; 0 when no advance. */
  advance_payment: number;
  /** When the booking was made / advance paid. Usually now. */
  booking_date_time: string;
  /** The appointment; must be >= booking_date_time. */
  service_date_time: string;
  /** Never create as "completed" (the balance would stay outstanding). */
  status?: Exclude<BookingStatus, "completed">;
  notes?: string;
}

/** At least one field. `items` replaces all lines and re-prices at today's prices. */
export interface UpdateBookingBody {
  phone_number?: string;
  items?: BookingItemInput[];
  /** The new TOTAL advance, not an increment. */
  advance_payment?: number;
  booking_date_time?: string;
  service_date_time?: string;
  status?: BookingStatus;
  notes?: string;
}

/** Query params for GET /api/bookings: exact ISO instants, empty values omitted. */
export interface BookingListFilters {
  status?: BookingStatus;
  phone_number?: string;
  booking_from?: string;
  booking_to?: string;
  service_from?: string;
  service_to?: string;
}

// ---- Responses ----

export interface BookingPreviewLine {
  item_type: BookingItemType;
  item_id: string;
  item_name: string;
  quantity: number;
  catalog_unit_price: number;
  final_unit_price: number;
  catalog_line_total: number;
  final_line_total: number;
  /** final_line_total - catalog_line_total: negative = discount, positive = surcharge. */
  adjustment_amount: number;
  /** Key absent when not sent. */
  price_adjustment_reason?: string;
  services_in_deal?: { id: string; name: string }[];
}

export interface BookingPreview {
  items: BookingPreviewLine[];
  catalog_total: number;
  final_total: number;
  advance_payment: number;
  remaining_amount: number;
  total_adjustment: number;
}

export type BookingLine = Omit<BookingPreviewLine, "price_adjustment_reason"> & {
  id: string;
  price_adjustment_reason: string | null;
};

export interface Booking {
  id: string;
  status: BookingStatus;
  booking_date_time: string;
  service_date_time: string;
  notes: string | null;
  customer: { name: string; phone_number: string; notes: string | null };
  items: BookingLine[];
  catalog_total: number;
  final_total: number;
  advance_payment: number;
  paid_amount: number;
  /** 0 once completed via update. */
  remaining_amount: number;
  total_adjustment: number;
  created_at: string;
  updated_at: string;
}
