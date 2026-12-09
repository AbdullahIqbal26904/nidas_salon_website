import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { DEFAULT_REPORT_RANGE, toReportQuery, type ReportRange } from "@/lib/utils/reportRange";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, Pagination, RequestStatus } from "@/types/api";
import { expensesService, MAX_LIMIT } from "./expensesService";
import { groupByCategory, PAGE_SIZE, type CategoryTotal } from "./expenseUtils";
import type {
  CreateExpenseBody,
  CreateExpenseCategoryBody,
  Expense,
  ExpenseCategory,
  ExpenseListQuery,
  ExpenseSummary,
  UpdateExpenseBody,
  UpdateExpenseCategoryBody,
} from "./types";

/** The category breakdown pages through the range up to this many records. */
export const BREAKDOWN_MAX_RECORDS = 2_000;

export interface ExpenseFilters {
  range: ReportRange;
  /** "" = all categories. */
  categoryId: string;
  search: string;
  page: number;
}

type RangeErrors = Partial<Record<"start_date" | "end_date", string>>;

interface ExpensesState {
  filters: ExpenseFilters;
  list: {
    items: Expense[];
    pagination: Pagination | null;
    summary: ExpenseSummary | null;
    status: RequestStatus;
    error: ApiError | null;
    rangeErrors: RangeErrors;
    requestId: string | null;
    /** Bumped by every mutation; pages refetch the list and breakdown when it changes. */
    version: number;
  };
  categories: {
    items: ExpenseCategory[];
    status: RequestStatus;
    error: ApiError | null;
  };
  breakdown: {
    items: CategoryTotal[];
    status: RequestStatus;
    error: ApiError | null;
    /** More records than BREAKDOWN_MAX_RECORDS: totals cover only the newest ones. */
    truncated: boolean;
    requestId: string | null;
  };
  /** Expenses and categories with a save/delete in flight. */
  busyIds: string[];
}

const initialState: ExpensesState = {
  filters: { range: DEFAULT_REPORT_RANGE, categoryId: "", search: "", page: 1 },
  list: {
    items: [],
    pagination: null,
    summary: null,
    status: "idle",
    error: null,
    rangeErrors: {},
    requestId: null,
    version: 0,
  },
  categories: { items: [], status: "idle", error: null },
  breakdown: { items: [], status: "idle", error: null, truncated: false, requestId: null },
  busyIds: [],
};

/** List query for the current filters; null when the custom range is incomplete. */
export function buildExpenseQuery(filters: ExpenseFilters, now = new Date()): ExpenseListQuery | null {
  const range = toReportQuery(filters.range, now);
  if (!range) return null;
  const search = filters.search.trim();
  return {
    ...range,
    page: filters.page,
    limit: PAGE_SIZE,
    ...(search && { search }),
    ...(filters.categoryId && { category_id: filters.categoryId }),
  };
}

const byName = (a: ExpenseCategory, b: ExpenseCategory) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

// ---- Expenses ----------------------------------------------------------------

export const fetchExpenses = createAppThunk("expenses/fetch", async (_: void, { getState, rejectWithValue, signal }) => {
  const query = buildExpenseQuery(getState().expenses.filters);
  if (!query) return rejectWithValue({ message: "Choose a valid date range.", status: 400 });
  try {
    return await expensesService.list(query, signal);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/**
 * There's no per-category totals endpoint: page through the whole range
 * (limit 100) and group on the client. Ignores the category/search filters.
 */
export const fetchExpenseBreakdown = createAppThunk(
  "expenses/fetchBreakdown",
  async (_: void, { getState, rejectWithValue, signal }) => {
    const range = toReportQuery(getState().expenses.filters.range);
    if (!range) return rejectWithValue({ message: "Choose a valid date range.", status: 400 });
    try {
      const all: Expense[] = [];
      let truncated = false;
      for (let page = 1; ; page++) {
        const res = await expensesService.list({ ...range, page, limit: MAX_LIMIT }, signal);
        all.push(...res.data);
        if (page >= res.pagination.total_pages || res.data.length === 0) break;
        if (all.length >= BREAKDOWN_MAX_RECORDS) {
          truncated = true;
          break;
        }
      }
      return { items: groupByCategory(all), truncated };
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

const isExpenseGone = (error: ApiError) => error.status === 404 && /expense not found/i.test(error.message);
const isCategoryGone = (error: ApiError) => error.status === 404 && /expense category not found/i.test(error.message);

export const createExpense = createAppThunk("expenses/create", async (body: CreateExpenseBody, { dispatch, rejectWithValue }) => {
  try {
    return await expensesService.create(body);
  } catch (e) {
    const error = toApiError(e);
    if (isCategoryGone(error)) dispatch(fetchExpenseCategories());
    return rejectWithValue(error);
  }
});

export const updateExpense = createAppThunk(
  "expenses/update",
  async ({ id, changes }: { id: string; changes: UpdateExpenseBody }, { dispatch, rejectWithValue }) => {
    try {
      return await expensesService.update(id, changes);
    } catch (e) {
      const error = toApiError(e);
      if (isCategoryGone(error)) dispatch(fetchExpenseCategories());
      return rejectWithValue(error);
    }
  },
  { condition: ({ id }, { getState }) => !getState().expenses.busyIds.includes(id) },
);

export const deleteExpense = createAppThunk(
  "expenses/delete",
  async (id: string, { rejectWithValue }) => {
    try {
      return await expensesService.remove(id);
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  { condition: (id, { getState }) => !getState().expenses.busyIds.includes(id) },
);

// ---- Categories --------------------------------------------------------------

export const fetchExpenseCategories = createAppThunk(
  "expenses/fetchCategories",
  async (_: void, { rejectWithValue }) => {
    try {
      return await expensesService.listAllCategories();
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  { condition: (_, { getState }) => getState().expenses.categories.status !== "loading" },
);

export const createExpenseCategory = createAppThunk(
  "expenses/createCategory",
  async (body: CreateExpenseCategoryBody, { rejectWithValue }) => {
    try {
      return await expensesService.createCategory(body);
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

export const updateExpenseCategory = createAppThunk(
  "expenses/updateCategory",
  async ({ id, changes }: { id: string; changes: UpdateExpenseCategoryBody }, { dispatch, rejectWithValue }) => {
    try {
      return await expensesService.updateCategory(id, changes);
    } catch (e) {
      const error = toApiError(e);
      if (isCategoryGone(error)) dispatch(fetchExpenseCategories());
      return rejectWithValue(error);
    }
  },
  { condition: ({ id }, { getState }) => !getState().expenses.busyIds.includes(id) },
);

export const deleteExpenseCategory = createAppThunk(
  "expenses/deleteCategory",
  async (id: string, { dispatch, rejectWithValue }) => {
    try {
      return await expensesService.removeCategory(id);
    } catch (e) {
      const error = toApiError(e);
      if (isCategoryGone(error)) dispatch(fetchExpenseCategories());
      return rejectWithValue(error);
    }
  },
  { condition: (id, { getState }) => !getState().expenses.busyIds.includes(id) },
);

// ---- Slice -------------------------------------------------------------------

const busyAdd = (state: ExpensesState, id: string) => {
  if (!state.busyIds.includes(id)) state.busyIds.push(id);
};
const busyRemove = (state: ExpensesState, id: string) => {
  state.busyIds = state.busyIds.filter((x) => x !== id);
};

const expensesSlice = createSlice({
  name: "expenses",
  initialState,
  reducers: {
    /** Any filter change except paging goes back to page 1. */
    expenseFiltersChanged(state, action: PayloadAction<Partial<Omit<ExpenseFilters, "page">>>) {
      Object.assign(state.filters, action.payload, { page: 1 });
      state.list.rangeErrors = {};
    },
    expensePageChanged(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
    expensesInvalidated(state) {
      state.list.version += 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchExpenses.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        const { data, pagination, summary } = action.payload;
        state.list.requestId = null;
        // A delete emptied the last page: step back to the new last page (the page refetches).
        if (data.length === 0 && state.filters.page > 1 && pagination.total_pages > 0) {
          state.filters.page = pagination.total_pages;
          return;
        }
        state.list.status = "succeeded";
        state.list.items = data;
        state.list.pagination = pagination;
        state.list.summary = summary;
        state.list.rangeErrors = {};
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.requestId = null;
        if (action.meta.aborted) {
          state.list.status = "idle";
          return;
        }
        const error = action.payload ?? { message: action.error.message ?? "Could not load expenses." };
        state.list.status = "failed";
        const rangeErrors: RangeErrors = {
          ...(error.errors?.start_date?.[0] && { start_date: error.errors.start_date[0] }),
          ...(error.errors?.end_date?.[0] && { end_date: error.errors.end_date[0] }),
        };
        state.list.rangeErrors = rangeErrors;
        state.list.error = Object.keys(rangeErrors).length ? null : error;
      })

      .addCase(fetchExpenseBreakdown.pending, (state, action) => {
        state.breakdown.status = "loading";
        state.breakdown.error = null;
        state.breakdown.requestId = action.meta.requestId;
      })
      .addCase(fetchExpenseBreakdown.fulfilled, (state, action) => {
        if (state.breakdown.requestId !== action.meta.requestId) return;
        state.breakdown = { ...action.payload, status: "succeeded", error: null, requestId: null };
      })
      .addCase(fetchExpenseBreakdown.rejected, (state, action) => {
        if (state.breakdown.requestId !== action.meta.requestId) return;
        state.breakdown.requestId = null;
        state.breakdown.status = action.meta.aborted ? "idle" : "failed";
        if (!action.meta.aborted) state.breakdown.error = action.payload ?? { message: "Could not load the breakdown." };
      })

      .addCase(fetchExpenseCategories.pending, (state) => {
        state.categories.status = "loading";
        state.categories.error = null;
      })
      .addCase(fetchExpenseCategories.fulfilled, (state, action) => {
        state.categories.status = "succeeded";
        state.categories.items = [...action.payload].sort(byName);
      })
      .addCase(fetchExpenseCategories.rejected, (state, action) => {
        state.categories.status = "failed";
        state.categories.error = action.payload ?? { message: "Could not load categories." };
      })
      .addCase(createExpenseCategory.fulfilled, (state, action) => {
        state.categories.items = [...state.categories.items.filter((c) => c.id !== action.payload.id), action.payload].sort(byName);
      })
      .addCase(updateExpenseCategory.fulfilled, (state, action) => {
        const updated = action.payload;
        state.categories.items = state.categories.items.map((c) => (c.id === updated.id ? updated : c)).sort(byName);
        // Rows show category_name: patch them now; the version bump refetches anyway.
        for (const e of state.list.items) if (e.category_id === updated.id) e.category_name = updated.name;
        state.list.version += 1;
      })
      .addCase(deleteExpenseCategory.fulfilled, (state, action) => {
        state.categories.items = state.categories.items.filter((c) => c.id !== action.meta.arg);
        if (state.filters.categoryId === action.meta.arg) {
          state.filters.categoryId = "";
          state.filters.page = 1;
        }
        state.list.version += 1;
      })

      // Any expense mutation (or a stale row) means the list and totals need a refetch.
      .addMatcher(isAnyOf(createExpense.fulfilled, updateExpense.fulfilled, deleteExpense.fulfilled), (state) => {
        state.list.version += 1;
      })
      .addMatcher(isAnyOf(updateExpense.rejected, deleteExpense.rejected), (state, action) => {
        if (action.payload && isExpenseGone(action.payload)) state.list.version += 1;
      })
      .addMatcher(isAnyOf(updateExpense.fulfilled), (state, action) => {
        const i = state.list.items.findIndex((e) => e.id === action.payload.id);
        if (i >= 0) state.list.items[i] = action.payload;
      })

      // Busy flags (pending is dispatched synchronously, so the thunk conditions see them).
      .addMatcher(isAnyOf(updateExpense.pending, updateExpenseCategory.pending), (state, action) => busyAdd(state, action.meta.arg.id))
      .addMatcher(isAnyOf(deleteExpense.pending, deleteExpenseCategory.pending), (state, action) => busyAdd(state, action.meta.arg))
      .addMatcher(
        isAnyOf(updateExpense.fulfilled, updateExpense.rejected, updateExpenseCategory.fulfilled, updateExpenseCategory.rejected),
        (state, action) => busyRemove(state, action.meta.arg.id),
      )
      .addMatcher(
        isAnyOf(deleteExpense.fulfilled, deleteExpense.rejected, deleteExpenseCategory.fulfilled, deleteExpenseCategory.rejected),
        (state, action) => busyRemove(state, action.meta.arg),
      );
  },
});

export const { expenseFiltersChanged, expensePageChanged, expensesInvalidated } = expensesSlice.actions;
export default expensesSlice.reducer;

export const selectExpenses = (state: RootState) => state.expenses;
export { isExpenseGone, isCategoryGone };
