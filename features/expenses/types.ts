import type { Pagination } from "@/types/api";

export interface ExpenseCategory {
  id: string;
  /** Stored in Title Case, unique case-insensitively, ≤ 100 chars. */
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  /** A number (not a string): > 0, ≤ 99,999,999.99, 2 decimals. */
  amount: number;
  /** ISO UTC. A date-only value was stored as 00:00Z (05:00 PKT the same day). */
  spent_at: string;
  category_id: string;
  category_name: string | null;
  notes: string | null;
  created_by_admin_id: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseSummary {
  /** Whole filtered range (all pages). */
  total_amount: number;
  count: number;
}

export interface ExpenseListResponse {
  success: true;
  data: Expense[];
  pagination: Pagination;
  summary: ExpenseSummary;
}

export interface ExpenseListQuery {
  start_date: string;
  end_date: string;
  page?: number;
  limit?: number;
  search?: string;
  category_id?: string;
}

export interface CreateExpenseBody {
  amount: number;
  /** "YYYY-MM-DD" (or a full ISO time). */
  spent_at: string;
  category_id: string;
  /** "" clears; null is rejected. */
  notes?: string;
}

/** At least one field. */
export type UpdateExpenseBody = Partial<CreateExpenseBody>;

export interface CreateExpenseCategoryBody {
  name: string;
  /** "" clears; null is rejected. */
  description?: string;
}

export type UpdateExpenseCategoryBody = Partial<CreateExpenseCategoryBody>;

export interface DeletedResult {
  id: string;
  deleted: true;
}
