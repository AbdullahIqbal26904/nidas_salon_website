import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { productsInvalidated } from "@/features/catalog/catalogSlice";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, CountPagination, RequestStatus } from "@/types/api";
import { placeOrder } from "./cartSlice";
import { ordersService } from "./ordersService";
import { resolveDateRange, type DateRange } from "@/lib/utils/dates";
import type { Order, OrderListFilters, OrderStatus, PaymentMethod, UpdateOrderBody } from "./types";

export const ORDERS_PAGE_SIZE = 20;
export const CUSTOMER_ORDERS_PAGE_SIZE = 10;

interface OrderPage {
  items: Order[];
  pagination: CountPagination | null;
  status: RequestStatus;
  error: ApiError | null;
  requestId: string | null;
}

export type OrderSearchMode = "billing" | "phone";

export interface OrdersQuery {
  page: number;
  limit: number;
  status?: OrderStatus;
  payment_method?: PaymentMethod;
  /** Presets are resolved at fetch time, so "Today" rolls over at midnight. */
  range: DateRange;
  /** `value` is already validated: a billing fragment (≤ 32 chars) or a full 8–20 digit phone. */
  search: { mode: OrderSearchMode; value?: string };
}

const DEFAULT_QUERY: OrdersQuery = {
  page: 1,
  limit: ORDERS_PAGE_SIZE,
  range: { preset: "today" },
  search: { mode: "billing" },
};

/** Turns the UI query into API filters (empty values omitted). */
export function buildOrderFilters(query: OrdersQuery, now = new Date()): OrderListFilters {
  const { search } = query;
  return {
    ...(query.status && { status: query.status }),
    ...(query.payment_method && { payment_method: query.payment_method }),
    ...resolveDateRange(query.range, now),
    ...(search.value && (search.mode === "phone" ? { phone_number: search.value } : { billing_number: search.value })),
  };
}

interface OrdersState {
  query: OrdersQuery;
  list: OrderPage & { version: number };
  byId: Record<string, { data: Order | null; status: RequestStatus; error: ApiError | null }>;
  /** Order history per customer phone (customer detail page). */
  byCustomer: Record<string, OrderPage & { page: number }>;
}

const emptyPage = (): OrderPage => ({ items: [], pagination: null, status: "idle", error: null, requestId: null });

const initialState: OrdersState = {
  query: DEFAULT_QUERY,
  list: { ...emptyPage(), version: 0 },
  byId: {},
  byCustomer: {},
};

// ---- Thunks ----------------------------------------------------------------

export const fetchOrders = createAppThunk("orders/fetchList", async (_: void, { getState, rejectWithValue }) => {
  const query = getState().orders.query;
  try {
    return await ordersService.list(query.page, query.limit, buildOrderFilters(query));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchOrder = createAppThunk("orders/fetchOne", async (id: string, { rejectWithValue }) => {
  try {
    return await ordersService.get(id);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchCustomerOrders = createAppThunk(
  "orders/fetchForCustomer",
  async ({ phone, page }: { phone: string; page: number }, { rejectWithValue }) => {
    try {
      return await ordersService.list(page, CUSTOMER_ORDERS_PAGE_SIZE, { phone_number: phone });
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

/** Prefer status / payment / notes changes; sending items re-prices at today's prices. */
export const updateOrder = createAppThunk(
  "orders/update",
  async ({ id, changes }: { id: string; changes: UpdateOrderBody }, { dispatch, rejectWithValue }) => {
    try {
      const order = await ordersService.update(id, changes);
      dispatch(productsInvalidated());
      return order;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

export const deleteOrder = createAppThunk("orders/delete", async (id: string, { dispatch, rejectWithValue }) => {
  try {
    await ordersService.remove(id);
    dispatch(productsInvalidated());
    return id;
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

// ---- Slice -----------------------------------------------------------------

function cache(state: OrdersState, order: Order) {
  state.byId[order.id] = { data: order, status: "succeeded", error: null };
}

/** Apply a change to every place an order is shown. */
function replaceEverywhere(state: OrdersState, order: Order) {
  cache(state, order);
  const swap = (items: Order[]) => items.map((o) => (o.id === order.id ? order : o));
  state.list.items = swap(state.list.items);
  for (const entry of Object.values(state.byCustomer)) entry.items = swap(entry.items);
}

const ordersSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {
    /** Any filter change goes back to page 1. */
    orderFiltersChanged(state, action: PayloadAction<Partial<Pick<OrdersQuery, "status" | "payment_method" | "range" | "search">>>) {
      Object.assign(state.query, action.payload);
      state.query.page = 1;
    },
    orderFiltersReset(state) {
      state.query = DEFAULT_QUERY;
    },
    orderPageChanged(state, action: PayloadAction<number>) {
      state.query.page = Math.max(1, action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      // List
      .addCase(fetchOrders.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchOrders.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        const { items, pagination } = action.payload;
        if (items.length === 0 && state.query.page > pagination.total_pages) {
          state.query.page = pagination.total_pages;
          return;
        }
        state.list.items = items;
        state.list.pagination = pagination;
        state.list.status = "succeeded";
      })
      .addCase(fetchOrders.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load orders." };
      })

      // Detail
      .addCase(fetchOrder.pending, (state, action) => {
        const entry = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = { data: entry?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchOrder.fulfilled, (state, action) => cache(state, action.payload))
      .addCase(fetchOrder.rejected, (state, action) => {
        state.byId[action.meta.arg] = {
          data: null,
          status: "failed",
          error: action.payload ?? { message: "Could not load this order." },
        };
      })

      // Customer history
      .addCase(fetchCustomerOrders.pending, (state, action) => {
        const { phone, page } = action.meta.arg;
        const prev = state.byCustomer[phone] ?? { ...emptyPage(), page };
        state.byCustomer[phone] = { ...prev, page, status: "loading", error: null, requestId: action.meta.requestId };
      })
      .addCase(fetchCustomerOrders.fulfilled, (state, action) => {
        const entry = state.byCustomer[action.meta.arg.phone];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.items = action.payload.items;
        entry.pagination = action.payload.pagination;
        entry.status = "succeeded";
      })
      .addCase(fetchCustomerOrders.rejected, (state, action) => {
        const entry = state.byCustomer[action.meta.arg.phone];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.status = "failed";
        entry.error = action.payload ?? { message: "Could not load orders." };
      })

      // Mutations
      .addCase(placeOrder.fulfilled, (state, action) => {
        cache(state, action.payload);
        delete state.byCustomer[action.payload.customer.phone_number];
        state.list.version++;
      })
      .addCase(updateOrder.fulfilled, (state, action) => {
        replaceEverywhere(state, action.payload);
        state.list.version++;
      })
      .addCase(deleteOrder.fulfilled, (state, action) => {
        const id = action.payload;
        delete state.byId[id];
        state.list.items = state.list.items.filter((o) => o.id !== id);
        for (const entry of Object.values(state.byCustomer)) entry.items = entry.items.filter((o) => o.id !== id);
        state.list.version++;
      });
  },
});

export const { orderFiltersChanged, orderFiltersReset, orderPageChanged } = ordersSlice.actions;
export default ordersSlice.reducer;

// ---- Selectors -------------------------------------------------------------

export const selectOrdersQuery = (state: RootState) => state.orders.query;
export const selectOrdersList = (state: RootState) => state.orders.list;
export const selectOrderEntry = (id: string) => (state: RootState) => state.orders.byId[id];
export const selectCustomerOrders = (phone: string) => (state: RootState) => state.orders.byCustomer[phone];
