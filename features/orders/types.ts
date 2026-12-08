export type ItemType = "service" | "deal" | "product";
export type PaymentMethod = "cash" | "card" | "easypaisa" | "jazzcash";
export type OrderStatus = "pending" | "completed" | "cancelled";

// ---- Requests ----

export interface OrderItemInput {
  item_type: ItemType;
  item_id: string;
  /** Integer > 0, default 1. */
  quantity?: number;
  /** Per-unit override: > 0 and <= catalog unit price. Requires discount_reason. */
  final_price?: number;
  discount_reason?: string;
}

export interface CreateOrderBody {
  phone_number: string;
  items: OrderItemInput[];
  payment_method: PaymentMethod;
  status?: OrderStatus;
  notes?: string;
}

/** At least one field. Sending `items` replaces all lines and re-prices at today's prices. */
export interface UpdateOrderBody {
  phone_number?: string;
  items?: OrderItemInput[];
  payment_method?: PaymentMethod;
  status?: OrderStatus;
  notes?: string;
}

/** Query params for GET /api/orders. Empty values must be omitted (the API rejects them). */
export interface OrderListFilters {
  status?: OrderStatus;
  payment_method?: PaymentMethod;
  /** Exact match, 8–20 chars. */
  phone_number?: string;
  /** Partial, case-insensitive, 1–32 chars ("0481" matches "BL-260321-0481"). */
  billing_number?: string;
  /** ISO datetime with offset; created_at >= from_date. */
  from_date?: string;
  /** ISO datetime with offset; created_at <= to_date (must be >= from_date). */
  to_date?: string;
}

// ---- Responses ----

export interface PreviewLine {
  item_type: ItemType;
  item_id: string;
  item_name: string;
  quantity: number;
  catalog_unit_price: number;
  final_unit_price: number;
  catalog_line_total: number;
  final_line_total: number;
  discount_amount: number;
  /** Key absent when not provided. */
  discount_reason?: string;
  services_in_deal?: { id: string; name: string }[];
}

export interface OrderPreview {
  /** Same order as the request. */
  items: PreviewLine[];
  subtotal: number;
  total_discount: number;
  final_total: number;
}

export type OrderLine = Omit<PreviewLine, "discount_reason"> & {
  id: string;
  discount_reason: string | null;
};

export interface Order {
  id: string;
  billing_number: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  notes: string | null;
  customer: { name: string; phone_number: string; notes: string | null };
  items: OrderLine[];
  subtotal: number;
  total_discount: number;
  final_total: number;
  /** The sale date. */
  created_at: string;
  updated_at: string;
}
