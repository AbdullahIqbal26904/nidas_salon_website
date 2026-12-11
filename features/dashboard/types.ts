export type PaymentMethod = "cash" | "card" | "easypaisa" | "jazzcash";

export interface AmountCount {
  amount: number;
  count: number;
}

export interface Dashboard {
  /** Resolved UTC instants. */
  date_range: { start_date: string; end_date: string };
  /** "YYYY-MM-DD" in Pakistan. */
  today: string;
  is_owner: boolean;
  /** Created in range. */
  orders: { total: number; completed: number; pending: number; cancelled: number };
  /** Service time in range. */
  bookings: { total: number; scheduled: number; completed: number; cancelled: number };
  new_customers: number;
  /** Always "right now": every pending order; items = latest 10. */
  pending_orders: {
    count: number;
    items: {
      id: string;
      billing_number: string;
      customer_name: string | null;
      customer_phone: string;
      total_amount: number;
      payment_method: PaymentMethod;
      created_at: string;
    }[];
  };
  /** Always "right now": scheduled with service time ≥ now; items = next 10, soonest first. */
  upcoming_bookings: {
    count: number;
    items: {
      id: string;
      service_date_time: string;
      customer_name: string | null;
      customer_phone: string;
      item_names: string[];
      final_total: number;
      advance_payment: number;
      remaining_amount: number;
    }[];
  };
  /** Always "right now"; items = first 5. */
  low_stock: {
    count: number;
    items: { id: string; name: string; sku: string; brand_name: string | null; current_stock: number; reorder_level: number }[];
  };
  /** Always today. */
  staff: { active_employees: number; present_today: number; clocked_in_now: number };
  /** Owner only; null for everyone else. Never show zeros in its place. */
  sales: null | {
    total: number;
    orders: AmountCount;
    orders_by_payment_method: Record<PaymentMethod, number>;
    booking_advances: AmountCount;
    booking_completions: AmountCount;
    counter_sales: AmountCount;
  };
}

export interface DashboardQuery {
  start_date: string;
  end_date: string;
}
