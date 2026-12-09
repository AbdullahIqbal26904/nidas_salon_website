import { fieldError } from "@/lib/api/errors";
import { toDayString } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/format";
import type { ApiError } from "@/types/api";
import type { CreateExpenseBody, Expense, ExpenseCategory, UpdateExpenseBody } from "./types";

export const AMOUNT_MAX = 99_999_999.99;
export const CATEGORY_NAME_MAX = 100;
export const PAGE_SIZE = 25;

/** Toast text the handoff asks for on the "category in use" 409. */
export const CATEGORY_IN_USE_MESSAGE = "This category is used by expenses. Reassign or delete them first.";

// ---- Amount ------------------------------------------------------------------

/** Parses a typed amount ("3,200.5" → 3200.5). Max 2 decimals, > 0, ≤ 99,999,999.99. */
export function parseAmount(text: string): { value: number | null; error?: string } {
  const clean = text.replace(/,/g, "").trim();
  if (!clean) return { value: null, error: "Enter an amount." };
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return { value: null, error: /^\d+\.\d{3,}$/.test(clean) ? "Use at most 2 decimal places." : "Enter a valid amount." };
  }
  const value = Number(clean);
  if (value <= 0) return { value: null, error: "Amount must be greater than 0." };
  if (value > AMOUNT_MAX) return { value: null, error: "Amount must be at most 99,999,999.99." };
  return { value };
}

const withPaisa = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: process.env.NEXT_PUBLIC_CURRENCY || "PKR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "Rs 3,200", or "Rs 9,500.50" when there are paisa (never "9,500.5"). */
export const formatAmount = (value: number) =>
  Number.isInteger(Math.round(value * 100) / 100) ? formatCurrency(value) : withPaisa.format(value);

// ---- Expense form -----------------------------------------------------------

export interface ExpenseFormValues {
  amount: string;
  /** Local day, "YYYY-MM-DD". */
  day: string;
  categoryId: string;
  notes: string;
}

export type ExpenseFormErrors = Partial<Record<"amount" | "day" | "categoryId" | "notes", string>>;

/** Local day an expense belongs to (a date-only spent_at is 00:00Z = 05:00 PKT, the same day). */
export const expenseDay = (spentAt: string) => {
  const d = new Date(spentAt);
  return Number.isNaN(d.getTime()) ? "" : toDayString(d);
};

export const emptyExpenseForm = (today: string, categoryId = ""): ExpenseFormValues => ({
  amount: "",
  day: today,
  categoryId,
  notes: "",
});

export const expenseToForm = (e: Expense): ExpenseFormValues => ({
  amount: Number.isInteger(e.amount) ? String(e.amount) : e.amount.toFixed(2),
  day: expenseDay(e.spent_at),
  categoryId: e.category_id,
  notes: e.notes ?? "",
});

export function validateExpense(values: ExpenseFormValues): ExpenseFormErrors {
  const errors: ExpenseFormErrors = {};
  const amount = parseAmount(values.amount);
  if (amount.error) errors.amount = amount.error;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.day)) errors.day = "Pick a date.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  return errors;
}

export function buildCreateExpense(values: ExpenseFormValues): CreateExpenseBody {
  const notes = values.notes.trim();
  return {
    amount: parseAmount(values.amount).value!,
    // Date only: the API stores it as 00:00Z, which is the same local day in Pakistan.
    spent_at: values.day,
    category_id: values.categoryId,
    ...(notes && { notes }),
  };
}

/** Only what changed (PUT needs ≥ 1 field). Cleared notes are sent as "" (null is rejected). */
export function buildExpenseChanges(original: Expense, values: ExpenseFormValues): UpdateExpenseBody {
  const changes: UpdateExpenseBody = {};
  const amount = parseAmount(values.amount).value;
  if (amount !== null && Math.round(amount * 100) !== Math.round(original.amount * 100)) changes.amount = amount;
  // Unchanged day: leave spent_at alone so a stored time isn't reset to midnight.
  if (values.day !== expenseDay(original.spent_at)) changes.spent_at = values.day;
  if (values.categoryId !== original.category_id) changes.category_id = values.categoryId;
  const notes = values.notes.trim();
  if (notes !== (original.notes ?? "").trim()) changes.notes = notes;
  return changes;
}

const API_FIELDS: Record<string, keyof ExpenseFormErrors> = {
  amount: "amount",
  spent_at: "day",
  category_id: "categoryId",
  notes: "notes",
};

/** Server errors → form fields, plus whatever has no field. */
export function mapExpenseErrors(error: ApiError | null): { fields: ExpenseFormErrors; general: string | null } {
  if (!error) return { fields: {}, general: null };
  if (/expense category not found/i.test(error.message)) {
    return { fields: { categoryId: "This category was just deleted. Choose another one." }, general: null };
  }
  const fields: ExpenseFormErrors = {};
  for (const [api, field] of Object.entries(API_FIELDS)) {
    const message = fieldError(error, api);
    if (message) fields[field] = message;
  }
  const hasFields = Object.keys(fields).length > 0;
  return { fields, general: hasFields && error.message === "Validation failed" ? null : error.message };
}

// ---- Categories --------------------------------------------------------------

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function mapExpenseCategoryErrors(error: ApiError | null): { name?: string; description?: string; general: string | null } {
  if (!error) return { general: null };
  if (/category name already exists/i.test(error.message)) return { name: "A category with this name already exists.", general: null };
  const name = fieldError(error, "name");
  const description = fieldError(error, "description");
  return { name, description, general: (name || description) && error.message === "Validation failed" ? null : error.message };
}

export const isCategoryInUse = (error: ApiError | null | undefined) =>
  error?.status === 409 && /expenses are linked/i.test(error.message);

export const categoryOptions = (categories: ExpenseCategory[]) => categories.map((c) => ({ value: c.id, label: c.name }));

// ---- Breakdown ---------------------------------------------------------------

export interface CategoryTotal {
  categoryId: string;
  name: string;
  total: number;
  count: number;
}

/** Totals per category, largest first. Summed in paisa. */
export function groupByCategory(expenses: Expense[]): CategoryTotal[] {
  const map = new Map<string, { name: string; cents: number; count: number }>();
  for (const e of expenses) {
    const entry = map.get(e.category_id) ?? { name: e.category_name ?? "Uncategorised", cents: 0, count: 0 };
    entry.cents += Math.round(e.amount * 100);
    entry.count += 1;
    map.set(e.category_id, entry);
  }
  return [...map.entries()]
    .map(([categoryId, v]) => ({ categoryId, name: v.name, total: v.cents / 100, count: v.count }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
