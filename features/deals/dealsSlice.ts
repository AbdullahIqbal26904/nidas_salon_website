import { createSlice, isFulfilled, type PayloadAction } from "@reduxjs/toolkit";
import { dealsInvalidated } from "@/features/catalog/catalogSlice";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { dealsService } from "./dealsService";
import type { CreateDealBody, Deal, DealStatus, UpdateDealBody } from "./types";

interface DealsState {
  /** All deals, newest first; search and status filtering run on the client. */
  list: { items: Deal[]; status: RequestStatus; error: ApiError | null };
  byId: Record<string, { data: Deal | null; status: RequestStatus; error: ApiError | null }>;
  filters: { search: string; status: DealStatus | "all" };
}

const initialState: DealsState = {
  list: { items: [], status: "idle", error: null },
  byId: {},
  filters: { search: "", status: "all" },
};

// ---- Thunks ----------------------------------------------------------------

export const fetchDeals = createAppThunk("deals/fetchAll", async (_: void, { rejectWithValue }) => {
  try {
    return await dealsService.listAll();
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchDeal = createAppThunk("deals/fetchOne", async (id: string, { rejectWithValue }) => {
  try {
    return await dealsService.get(id);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/** Every mutation returns the full deal and invalidates the POS / booking pickers. */
function mutation<A>(type: string, run: (arg: A) => Promise<Deal>) {
  return createAppThunk(type, async (arg: A, { dispatch, rejectWithValue }) => {
    try {
      const deal = await run(arg);
      dispatch(dealsInvalidated());
      return deal;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  });
}

export const createDeal = mutation("deals/create", (body: CreateDealBody) => dealsService.create(body));
export const updateDeal = mutation("deals/update", ({ id, changes }: { id: string; changes: UpdateDealBody }) =>
  dealsService.update(id, changes),
);
export const deactivateDeal = mutation("deals/deactivate", (id: string) => dealsService.deactivate(id));
export const reactivateDeal = mutation("deals/reactivate", (id: string) => dealsService.update(id, { is_active: true }));
export const addDealServices = mutation("deals/addServices", ({ id, serviceIds }: { id: string; serviceIds: string[] }) =>
  dealsService.addServices(id, serviceIds),
);
export const removeDealService = mutation("deals/removeService", ({ id, serviceId }: { id: string; serviceId: string }) =>
  dealsService.removeService(id, serviceId),
);

const mutations = [createDeal, updateDeal, deactivateDeal, reactivateDeal, addDealServices, removeDealService] as const;

// ---- Slice -----------------------------------------------------------------

const dealsSlice = createSlice({
  name: "deals",
  initialState,
  reducers: {
    dealFiltersChanged(state, action: PayloadAction<Partial<DealsState["filters"]>>) {
      Object.assign(state.filters, action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDeals.pending, (state) => {
        state.list.status = "loading";
        state.list.error = null;
      })
      .addCase(fetchDeals.fulfilled, (state, action) => {
        state.list = { items: action.payload, status: "succeeded", error: null };
      })
      .addCase(fetchDeals.rejected, (state, action) => {
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load deals." };
      })

      .addCase(fetchDeal.pending, (state, action) => {
        const entry = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = { data: entry?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchDeal.fulfilled, (state, action) => {
        state.byId[action.payload.id] = { data: action.payload, status: "succeeded", error: null };
      })
      .addCase(fetchDeal.rejected, (state, action) => {
        state.byId[action.meta.arg] = { data: null, status: "failed", error: action.payload ?? { message: "Could not load this deal." } };
      })

      // Any mutation: upsert the returned deal everywhere (new deals go to the top: newest first).
      .addMatcher(isFulfilled(...mutations), (state, action) => {
        const deal = action.payload;
        state.byId[deal.id] = { data: deal, status: "succeeded", error: null };
        const i = state.list.items.findIndex((d) => d.id === deal.id);
        if (i === -1) state.list.items.unshift(deal);
        else state.list.items[i] = deal;
      });
  },
});

export const { dealFiltersChanged } = dealsSlice.actions;
export default dealsSlice.reducer;

export const selectDeals = (state: RootState) => state.deals;
export const selectDealEntry = (id: string) => (state: RootState) => state.deals.byId[id];
