import { api } from "@/lib/api/client";
import type { DataEnvelope, ListEnvelope } from "@/types/api";
import type {
  CreateExpenseBody,
  CreateExpenseCategoryBody,
  DeletedResult,
  Expense,
  ExpenseCategory,
  ExpenseListQuery,
  ExpenseListResponse,
  UpdateExpenseBody,
  UpdateExpenseCategoryBody,
} from "./types";

/** The API's maximum page size, for both lists. */
export const MAX_LIMIT = 100;

export const expensesService = {
  async list(query: ExpenseListQuery, signal?: AbortSignal): Promise<ExpenseListResponse> {
    const { data } = await api.get<ExpenseListResponse>("/api/expenses", { params: query, signal });
    return data;
  },

  async create(body: CreateExpenseBody): Promise<Expense> {
    const { data } = await api.post<DataEnvelope<Expense>>("/api/expenses", body);
    return data.data;
  },

  async update(id: string, body: UpdateExpenseBody): Promise<Expense> {
    const { data } = await api.put<DataEnvelope<Expense>>(`/api/expenses/${encodeURIComponent(id)}`, body);
    return data.data;
  },

  async remove(id: string): Promise<DeletedResult> {
    const { data } = await api.delete<DataEnvelope<DeletedResult>>(`/api/expenses/${encodeURIComponent(id)}`);
    return data.data;
  },

  /** Every category, A→Z. Pages through in case there are ever more than 100. */
  async listAllCategories(): Promise<ExpenseCategory[]> {
    const all: ExpenseCategory[] = [];
    for (let page = 1; ; page++) {
      const { data } = await api.get<ListEnvelope<ExpenseCategory>>("/api/expense-categories", {
        params: { page, limit: MAX_LIMIT },
      });
      all.push(...data.data);
      if (page >= data.pagination.total_pages || data.data.length === 0) return all;
    }
  },

  async createCategory(body: CreateExpenseCategoryBody): Promise<ExpenseCategory> {
    const { data } = await api.post<DataEnvelope<ExpenseCategory>>("/api/expense-categories", body);
    return data.data;
  },

  async updateCategory(id: string, body: UpdateExpenseCategoryBody): Promise<ExpenseCategory> {
    const { data } = await api.put<DataEnvelope<ExpenseCategory>>(`/api/expense-categories/${encodeURIComponent(id)}`, body);
    return data.data;
  },

  async removeCategory(id: string): Promise<DeletedResult> {
    const { data } = await api.delete<DataEnvelope<DeletedResult>>(`/api/expense-categories/${encodeURIComponent(id)}`);
    return data.data;
  },
};
