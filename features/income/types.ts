/** GET /api/income (owner only). All money values are numbers rounded to 2 decimals; dates are ISO UTC. */

export type PaymentMethod = "cash" | "card" | "easypaisa" | "jazzcash";

export interface IncomeSummary {
  orders_income: number;
  bookings_advance_income: number;
  bookings_completion_income: number;
  retail_product_sales_income: number;
  /** Sum of the four sources. */
  total_income: number;
  total_expenses: number;
  /** total_income - total_expenses; can be negative. */
  net_income: number;
}

export interface OrderIncomeRow {
  source: "orders";
  order_id: string;
  created_at: string;
  customer_name: string | null;
  customer_phone: string;
  payment_method: PaymentMethod;
  income_amount: number;
}

export interface BookingAdvanceRow {
  source: "bookings_advance";
  booking_id: string;
  booking_date_time: string;
  service_date_time: string;
  booking_status: "scheduled" | "completed";
  customer_name: string | null;
  customer_phone: string;
  advance_payment_collected: number;
  final_amount: number;
  income_amount: number;
}

export interface BookingCompletionRow {
  source: "bookings_completion";
  booking_id: string;
  booking_date_time: string;
  service_date_time: string;
  booking_status: "completed";
  customer_name: string | null;
  customer_phone: string;
  total_booking_amount: number;
  advance_already_recorded: number;
  completion_income_collected: number;
  income_amount: number;
}

export interface RetailSaleRow {
  source: "retail_product_sales";
  stock_movement_id: string;
  created_at: string;
  product_id: string;
  product_name: string | null;
  product_sku: string | null;
  quantity_sold: number;
  unit_selling_price: number;
  income_amount: number;
  reference: string | null;
  reason: string | null;
  calculation_note: string;
}

export interface ExpenseRow {
  expense_id: string;
  category_id: string;
  category_name: string | null;
  spent_at: string;
  expense_amount: number;
  notes: string | null;
  created_by_admin_id: string | null;
  created_at: string;
}

export interface IncomeReport {
  date_range: { start_date: string; end_date: string };
  summary: IncomeSummary;
  source_record_counts: {
    orders: number;
    bookings_advance: number;
    bookings_completion: number;
    retail_product_sales: number;
    expenses: number;
  };
  sources_used: { key: string; description: string }[];
  audit: {
    orders: OrderIncomeRow[];
    bookings_advance: BookingAdvanceRow[];
    bookings_completion: BookingCompletionRow[];
    retail_product_sales: RetailSaleRow[];
    expenses: ExpenseRow[];
  };
}

export type AuditTab = keyof IncomeReport["audit"];

export interface IncomeQuery {
  start_date: string;
  end_date: string;
}
