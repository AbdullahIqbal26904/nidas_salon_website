import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { adminUpdated } from "@/features/auth/authSlice";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { incomeService } from "./incomeService";
import { classifyIncomeError, DEFAULT_INCOME_RANGE, toIncomeQuery, type IncomeRange } from "./incomeUtils";
import type { IncomeQuery, IncomeReport } from "./types";

/** The owner password is forgotten after this long without using the Income page. */
export const OWNER_PASSWORD_IDLE_MS = 10 * 60_000;

/** Why the page can't show data at all (as opposed to a retryable error). */
export type IncomeBlock = "forbidden" | "not_configured";

interface IncomeState {
  /**
   * Second factor for /api/income. Memory only: never persisted, cleared on
   * logout (root reducer), on a 401 for it, and after OWNER_PASSWORD_IDLE_MS.
   * Redacted from Redux DevTools (store/index.ts).
   */
  ownerPassword: string | null;
  lastActivityAt: number | null;
  /** Message on the password prompt ("Incorrect owner password.", "Locked after …"). */
  passwordError: string | null;

  range: IncomeRange;
  report: IncomeReport | null;
  /** The query `report` answers (its local bounds, for charting). */
  reportQuery: IncomeQuery | null;
  status: RequestStatus;
  error: ApiError | null;
  fieldErrors: Partial<Record<"start_date" | "end_date", string>>;
  blocked: IncomeBlock | null;
  requestId: string | null;
  fetchedAt: number | null;
}

const initialState: IncomeState = {
  ownerPassword: null,
  lastActivityAt: null,
  passwordError: null,
  range: DEFAULT_INCOME_RANGE,
  report: null,
  reportQuery: null,
  status: "idle",
  error: null,
  fieldErrors: {},
  blocked: null,
  requestId: null,
  fetchedAt: null,
};

export const fetchIncome = createAppThunk<
  { report: IncomeReport; query: IncomeQuery; fetchedAt: number },
  void
>(
  "income/fetch",
  async (_, { getState, dispatch, rejectWithValue, signal }) => {
    const { ownerPassword, range } = getState().income;
    const query = toIncomeQuery(range);
    if (!ownerPassword) return rejectWithValue({ message: "Enter the owner password to continue.", status: 401 });
    if (!query) return rejectWithValue({ message: "Choose a valid date range.", status: 400 });
    try {
      const report = await incomeService.getIncome(query, ownerPassword, signal);
      return { report, query, fetchedAt: Date.now() };
    } catch (e) {
      const error = toApiError(e);
      // The server says this admin is not the owner: hide the nav item too.
      if (classifyIncomeError(error) === "forbidden") dispatch(adminUpdated({ isOwner: false }));
      return rejectWithValue(error);
    }
  },
  // Nothing to send without a password (e.g. a focus refetch right after it was cleared).
  { condition: (_, { getState }) => !!getState().income.ownerPassword },
);

function clearReport(state: IncomeState) {
  state.report = null;
  state.reportQuery = null;
  state.status = "idle";
  state.error = null;
  state.fieldErrors = {};
  state.requestId = null;
  state.fetchedAt = null;
}

const incomeSlice = createSlice({
  name: "income",
  initialState,
  reducers: {
    ownerPasswordEntered: {
      reducer(state, action: PayloadAction<{ password: string; at: number }>) {
        state.ownerPassword = action.payload.password;
        state.lastActivityAt = action.payload.at;
        state.passwordError = null;
        state.blocked = null;
      },
      prepare(password: string) {
        return { payload: { password, at: Date.now() } };
      },
    },
    /** Lock: forget the password and the report together. */
    ownerPasswordCleared(state, action: PayloadAction<string | undefined>) {
      state.ownerPassword = null;
      state.lastActivityAt = null;
      state.passwordError = action.payload ?? null;
      clearReport(state);
    },
    incomeActivity: {
      reducer(state, action: PayloadAction<number>) {
        if (state.ownerPassword) state.lastActivityAt = action.payload;
      },
      prepare() {
        return { payload: Date.now() };
      },
    },
    incomeRangeChanged(state, action: PayloadAction<IncomeRange>) {
      state.range = action.payload;
      state.fieldErrors = {};
    },
    /** Leaving the page: don't keep the report around (password stays until idle timeout). */
    incomeReportCleared(state) {
      clearReport(state);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchIncome.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.fieldErrors = {};
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchIncome.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "succeeded";
        state.report = action.payload.report;
        state.reportQuery = action.payload.query;
        state.fetchedAt = action.payload.fetchedAt;
        state.lastActivityAt = action.payload.fetchedAt;
        state.requestId = null;
        state.blocked = null;
      })
      .addCase(fetchIncome.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        if (action.meta.aborted) {
          state.status = state.report ? "succeeded" : "idle";
          return;
        }
        const error = action.payload ?? { message: action.error.message ?? "Could not load income." };
        state.status = "failed";
        state.blocked = null;
        switch (classifyIncomeError(error)) {
          case "password_invalid":
          case "password_required":
            state.ownerPassword = null;
            state.lastActivityAt = null;
            state.passwordError =
              classifyIncomeError(error) === "password_invalid" ? "Incorrect owner password." : "Enter the owner password to continue.";
            clearReport(state);
            break;
          case "forbidden":
            state.blocked = "forbidden";
            state.ownerPassword = null;
            clearReport(state);
            break;
          case "not_configured":
            state.blocked = "not_configured";
            clearReport(state);
            break;
          case "validation": {
            const errors = error.errors ?? {};
            state.fieldErrors = {
              ...(errors.start_date?.[0] && { start_date: errors.start_date[0] }),
              ...(errors.end_date?.[0] && { end_date: errors.end_date[0] }),
            };
            state.error = Object.keys(state.fieldErrors).length ? null : error;
            break;
          }
          case "session":
            // The API client ends the session; the whole store resets.
            break;
          default:
            state.error = error;
        }
      });
  },
});

export const { ownerPasswordEntered, ownerPasswordCleared, incomeActivity, incomeRangeChanged, incomeReportCleared } =
  incomeSlice.actions;
export default incomeSlice.reducer;

export const selectIncome = (state: RootState) => state.income;
export const selectIncomeUnlocked = (state: RootState) => !!state.income.ownerPassword;
