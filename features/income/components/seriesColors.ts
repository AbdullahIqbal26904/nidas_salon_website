import type { IncomeSeriesKey } from "../incomeUtils";

/**
 * Categorical slots 1–4 of the validated reference palette, in fixed order
 * (adjacent-pair CVD ΔE ≥ 8 in a stack). Expenses use a neutral so they never
 * read as a fifth income source.
 */
export const SERIES_COLORS: Record<IncomeSeriesKey, string> = {
  orders: "#257de0",
  advances: "#f47230",
  completions: "#00b894",
  retail: "#f2a600",
};

export const EXPENSE_COLOR = "#78716c";
