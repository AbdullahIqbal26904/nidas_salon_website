import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, Pagination, RequestStatus } from "@/types/api";
import { buildCustomerListQuery, customersService } from "./customersService";
import type { CreateCustomerBody, Customer, UpdateCustomerBody } from "./types";

export const CUSTOMERS_PAGE_SIZE = 20;

interface DetailEntry {
  data: Customer | null;
  status: RequestStatus;
  error: ApiError | null;
}

export type LookupStatus = "idle" | "loading" | "found" | "notFound" | "error";

interface CustomersState {
  query: { page: number; limit: number; term: string };
  list: {
    items: Customer[];
    pagination: Pagination | null;
    status: RequestStatus;
    error: ApiError | null;
    /** Only the latest request may write results (debounced search can overlap). */
    requestId: string | null;
    /** Bumped by every create/update/delete; the list page refetches when it changes. */
    version: number;
  };
  /** Detail cache keyed by the exact stored phone number. */
  byPhone: Record<string, DetailEntry>;
  /** "Does this phone already exist?" check used by the add-customer form (and later the POS). */
  lookup: { phone: string | null; status: LookupStatus; customer: Customer | null };
}

const initialState: CustomersState = {
  query: { page: 1, limit: CUSTOMERS_PAGE_SIZE, term: "" },
  list: { items: [], pagination: null, status: "idle", error: null, requestId: null, version: 0 },
  byPhone: {},
  lookup: { phone: null, status: "idle", customer: null },
};

// ---- Thunks ----------------------------------------------------------------

export const fetchCustomers = createAppThunk("customers/fetchList", async (_: void, { getState, rejectWithValue }) => {
  const { page, limit, term } = getState().customers.query;
  try {
    return await customersService.list(buildCustomerListQuery(page, limit, term));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchCustomer = createAppThunk("customers/fetchOne", async (phone: string, { rejectWithValue }) => {
  try {
    return await customersService.get(phone);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/** Resolves to the customer, or null when the phone is free (404). */
export const lookupCustomer = createAppThunk("customers/lookup", async (phone: string, { rejectWithValue }) => {
  try {
    return await customersService.get(phone);
  } catch (e) {
    const error = toApiError(e);
    if (error.status === 404) return null;
    return rejectWithValue(error);
  }
});

export const createCustomer = createAppThunk("customers/create", async (body: CreateCustomerBody, { rejectWithValue }) => {
  try {
    return await customersService.create(body);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const updateCustomer = createAppThunk(
  "customers/update",
  async ({ phone, changes }: { phone: string; changes: UpdateCustomerBody }, { rejectWithValue }) => {
    try {
      return await customersService.update(phone, changes);
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

export const deleteCustomer = createAppThunk("customers/delete", async (phone: string, { rejectWithValue }) => {
  try {
    await customersService.remove(phone);
    return phone;
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

// ---- Slice -----------------------------------------------------------------

const cache = (state: CustomersState, customer: Customer) => {
  state.byPhone[customer.phone_number] = { data: customer, status: "succeeded", error: null };
};

const customersSlice = createSlice({
  name: "customers",
  initialState,
  reducers: {
    customerSearchChanged(state, action: PayloadAction<string>) {
      state.query.term = action.payload;
      state.query.page = 1;
    },
    customerPageChanged(state, action: PayloadAction<number>) {
      state.query.page = Math.max(1, action.payload);
    },
    customerLookupReset(state) {
      state.lookup = initialState.lookup;
    },
  },
  extraReducers: (builder) => {
    builder
      // List
      .addCase(fetchCustomers.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        const { items, pagination } = action.payload;
        // Deleting the last row of the last page leaves an empty page: step back.
        if (items.length === 0 && pagination.total_pages > 0 && state.query.page > pagination.total_pages) {
          state.query.page = pagination.total_pages;
          return;
        }
        state.list.items = items;
        state.list.pagination = pagination;
        state.list.status = "succeeded";
        for (const c of items) cache(state, c);
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load customers." };
      })

      // Detail
      .addCase(fetchCustomer.pending, (state, action) => {
        const entry = state.byPhone[action.meta.arg];
        state.byPhone[action.meta.arg] = { data: entry?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchCustomer.fulfilled, (state, action) => cache(state, action.payload))
      .addCase(fetchCustomer.rejected, (state, action) => {
        state.byPhone[action.meta.arg] = {
          data: null,
          status: "failed",
          error: action.payload ?? { message: "Could not load this customer." },
        };
      })

      // Lookup
      .addCase(lookupCustomer.pending, (state, action) => {
        state.lookup = { phone: action.meta.arg, status: "loading", customer: null };
      })
      .addCase(lookupCustomer.fulfilled, (state, action) => {
        if (state.lookup.phone !== action.meta.arg) return;
        state.lookup.status = action.payload ? "found" : "notFound";
        state.lookup.customer = action.payload;
        if (action.payload) cache(state, action.payload);
      })
      .addCase(lookupCustomer.rejected, (state, action) => {
        if (state.lookup.phone === action.meta.arg) state.lookup.status = "error";
      })

      // Mutations
      .addCase(createCustomer.fulfilled, (state, action) => {
        cache(state, action.payload);
        state.lookup = initialState.lookup;
        state.list.version++;
      })
      .addCase(updateCustomer.fulfilled, (state, action) => {
        const oldPhone = action.meta.arg.phone;
        const updated = action.payload;
        // A phone change renames the key: drop the old entry, cache under the new one.
        if (oldPhone !== updated.phone_number) delete state.byPhone[oldPhone];
        cache(state, updated);
        const i = state.list.items.findIndex((c) => c.phone_number === oldPhone);
        if (i !== -1) state.list.items[i] = updated;
        state.list.version++;
      })
      .addCase(deleteCustomer.fulfilled, (state, action) => {
        delete state.byPhone[action.payload];
        state.list.items = state.list.items.filter((c) => c.phone_number !== action.payload);
        state.list.version++;
      });
  },
});

export const { customerSearchChanged, customerPageChanged, customerLookupReset } = customersSlice.actions;
export default customersSlice.reducer;

// ---- Selectors -------------------------------------------------------------

export const selectCustomersQuery = (state: RootState) => state.customers.query;
export const selectCustomersList = (state: RootState) => state.customers.list;
export const selectCustomerLookup = (state: RootState) => state.customers.lookup;
export const selectCustomerEntry = (phone: string) => (state: RootState) => state.customers.byPhone[phone];
