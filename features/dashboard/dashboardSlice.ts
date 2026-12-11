import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { adminUpdated } from "@/features/auth/authSlice";
import { toApiError } from "@/lib/api/errors";
import { toReportQuery, type ReportPreset, type ReportRange } from "@/lib/utils/reportRange";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { dashboardService } from "./dashboardService";
import type { Dashboard, DashboardQuery } from "./types";

export const DASHBOARD_PRESETS: ReportPreset[] = ["today", "week", "month"];
export const DASHBOARD_MAX_DAYS = 366;
/** Refresh interval while the page is open. */
export const DASHBOARD_POLL_MS = 60_000;

type RangeErrors = Partial<Record<"start_date" | "end_date", string>>;

interface DashboardState {
  range: ReportRange;
  data: Dashboard | null;
  /** Range the shown data answers (so a range switch can dim stale numbers). */
  dataRangeKey: string | null;
  status: RequestStatus;
  error: ApiError | null;
  rangeErrors: RangeErrors;
  requestId: string | null;
  fetchedAt: number | null;
}

const initialState: DashboardState = {
  range: { preset: "today" },
  data: null,
  dataRangeKey: null,
  status: "idle",
  error: null,
  rangeErrors: {},
  requestId: null,
  fetchedAt: null,
};

/** "Today" sends no params: the server's Pakistan "today" is the reference. */
export function buildDashboardQuery(range: ReportRange, now = new Date()): DashboardQuery | null {
  if (range.preset === "today") return null;
  return toReportQuery(range, now);
}

export const rangeKey = (range: ReportRange) => JSON.stringify(range);

export const fetchDashboard = createAppThunk(
  "dashboard/fetch",
  async (_: void, { getState, dispatch, rejectWithValue, signal }) => {
    const { range } = getState().dashboard;
    if (range.preset !== "today" && !toReportQuery(range)) return rejectWithValue({ message: "Choose a valid date range.", status: 400 });
    try {
      const data = await dashboardService.get(buildDashboardQuery(range), signal);
      // Keep the owner flag in step with the server (drives the Income link too).
      if (getState().auth.admin && (getState().auth.admin?.isOwner === true) !== data.is_owner) {
        dispatch(adminUpdated({ isOwner: data.is_owner }));
      }
      return { data, key: rangeKey(range), fetchedAt: Date.now() };
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {
    dashboardRangeChanged(state, action: PayloadAction<ReportRange>) {
      state.range = action.payload;
      state.rangeErrors = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboard.pending, (state, action) => {
        state.status = "loading";
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        state.status = "succeeded";
        state.error = null;
        state.rangeErrors = {};
        state.data = action.payload.data;
        state.dataRangeKey = action.payload.key;
        state.fetchedAt = action.payload.fetchedAt;
      })
      .addCase(fetchDashboard.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        if (action.meta.aborted) {
          state.status = state.data ? "succeeded" : "idle";
          return;
        }
        const error = action.payload ?? { message: action.error.message ?? "Could not load the dashboard." };
        state.status = "failed";
        const rangeErrors: RangeErrors = {
          ...(error.errors?.start_date?.[0] && { start_date: error.errors.start_date[0] }),
          ...(error.errors?.end_date?.[0] && { end_date: error.errors.end_date[0] }),
        };
        state.rangeErrors = rangeErrors;
        // Keep showing the last numbers on a failed background refresh; the page shows a quiet notice.
        state.error = Object.keys(rangeErrors).length ? null : error;
      });
  },
});

export const { dashboardRangeChanged } = dashboardSlice.actions;
export default dashboardSlice.reducer;
export const selectDashboard = (state: RootState) => state.dashboard;
