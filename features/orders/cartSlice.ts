import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import { productsInvalidated } from "@/features/catalog/catalogSlice";
import { customersService } from "@/features/customers/customersService";
import type { Customer } from "@/features/customers/types";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { ordersService } from "./ordersService";
import type { ItemType, OrderItemInput, OrderPreview, OrderStatus, PaymentMethod, PreviewLine } from "./types";

export interface CartLine {
  key: string;
  item_type: ItemType;
  item_id: string;
  name: string;
  quantity: number;
  /** Stock cap for products; null = no cap. */
  maxQuantity: number | null;
  /** Per-unit price override (lower than catalog) with its required reason. */
  override: { price: number; reason: string } | null;
}

export type CustomerLookupStatus = "idle" | "loading" | "notFound" | "error";

interface CartState {
  customer: Customer | null;
  customerLookup: { phone: string | null; status: CustomerLookupStatus; error: ApiError | null };
  lines: CartLine[];
  payment_method: PaymentMethod;
  notes: string;
  /** Bumped on every change that affects pricing. */
  version: number;
  preview: {
    data: OrderPreview | null;
    /** Line keys in the order they were sent, so preview lines map back to cart lines. */
    keys: string[];
    /** Cart version the current data belongs to. */
    forVersion: number;
    status: RequestStatus;
    error: ApiError | null;
    requestId: string | null;
    requested: { version: number; keys: string[] } | null;
  };
  checkout: { status: RequestStatus; error: ApiError | null };
}

const initialState: CartState = {
  customer: null,
  customerLookup: { phone: null, status: "idle", error: null },
  lines: [],
  payment_method: "cash",
  notes: "",
  version: 0,
  preview: { data: null, keys: [], forVersion: -1, status: "idle", error: null, requestId: null, requested: null },
  checkout: { status: "idle", error: null },
};

export const toOrderItems = (lines: CartLine[]): OrderItemInput[] =>
  lines.map((line) => ({
    item_type: line.item_type,
    item_id: line.item_id,
    quantity: line.quantity,
    ...(line.override && { final_price: line.override.price, discount_reason: line.override.reason }),
  }));

// ---- Thunks ----------------------------------------------------------------

/** Attach an existing customer by phone; 404 means "create them first". */
export const findCustomerForCart = createAppThunk("cart/findCustomer", async (phone: string, { rejectWithValue }) => {
  try {
    return await customersService.get(phone);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/** Server-side pricing for the current cart. The only source of truth for prices. */
export const previewCart = createAppThunk("cart/preview", async (_: void, { getState, rejectWithValue }) => {
  const { lines } = getState().cart;
  if (lines.length === 0) return null;
  try {
    return await ordersService.preview(toOrderItems(lines));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/** Create the order. Omitting status means "completed" (charged, stock deducted). */
export const placeOrder = createAppThunk(
  "cart/placeOrder",
  async ({ status }: { status?: OrderStatus } = {}, { getState, dispatch, rejectWithValue }) => {
    const { customer, lines, payment_method, notes } = getState().cart;
    if (!customer) return rejectWithValue({ message: "Attach a customer before checking out." });
    if (lines.length === 0) return rejectWithValue({ message: "The cart is empty." });
    try {
      const order = await ordersService.create({
        phone_number: customer.phone_number,
        items: toOrderItems(lines),
        payment_method,
        ...(status && { status }),
        ...(notes.trim() && { notes: notes.trim() }),
      });
      dispatch(productsInvalidated());
      return order;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

// ---- Slice -----------------------------------------------------------------

function touched(state: CartState) {
  state.version++;
  state.checkout.error = null;
}

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    itemAdded(state, action: PayloadAction<Pick<CartLine, "item_type" | "item_id" | "name" | "maxQuantity">>) {
      const item = action.payload;
      // Same item without a price override: just bump the quantity.
      const existing = state.lines.find((l) => l.item_type === item.item_type && l.item_id === item.item_id && !l.override);
      if (existing) {
        if (existing.maxQuantity !== null && existing.quantity >= existing.maxQuantity) return;
        existing.quantity++;
      } else {
        state.lines.push({ ...item, key: nanoid(), quantity: 1, override: null });
      }
      touched(state);
    },
    quantityChanged(state, action: PayloadAction<{ key: string; quantity: number }>) {
      const line = state.lines.find((l) => l.key === action.payload.key);
      if (!line) return;
      let quantity = Math.max(1, Math.floor(action.payload.quantity) || 1);
      if (line.maxQuantity !== null) quantity = Math.min(quantity, Math.max(1, line.maxQuantity));
      if (quantity === line.quantity) return;
      line.quantity = quantity;
      touched(state);
    },
    lineRemoved(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter((l) => l.key !== action.payload);
      touched(state);
    },
    overrideSet(state, action: PayloadAction<{ key: string; price: number; reason: string }>) {
      const line = state.lines.find((l) => l.key === action.payload.key);
      if (!line) return;
      line.override = { price: action.payload.price, reason: action.payload.reason };
      touched(state);
    },
    overrideCleared(state, action: PayloadAction<string>) {
      const line = state.lines.find((l) => l.key === action.payload);
      if (!line?.override) return;
      line.override = null;
      touched(state);
    },
    paymentMethodChanged(state, action: PayloadAction<PaymentMethod>) {
      state.payment_method = action.payload;
      state.checkout.error = null;
    },
    notesChanged(state, action: PayloadAction<string>) {
      state.notes = action.payload;
    },
    customerAttached(state, action: PayloadAction<Customer>) {
      state.customer = action.payload;
      state.customerLookup = initialState.customerLookup;
      state.checkout.error = null;
    },
    customerDetached(state) {
      state.customer = null;
      state.customerLookup = initialState.customerLookup;
    },
    cartCleared: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(findCustomerForCart.pending, (state, action) => {
        state.customerLookup = { phone: action.meta.arg, status: "loading", error: null };
      })
      .addCase(findCustomerForCart.fulfilled, (state, action) => {
        if (state.customerLookup.phone !== action.meta.arg) return;
        state.customer = action.payload;
        state.customerLookup = initialState.customerLookup;
        state.checkout.error = null;
      })
      .addCase(findCustomerForCart.rejected, (state, action) => {
        if (state.customerLookup.phone !== action.meta.arg) return;
        const notFound = action.payload?.status === 404;
        state.customerLookup.status = notFound ? "notFound" : "error";
        state.customerLookup.error = notFound ? null : (action.payload ?? { message: "Lookup failed." });
      })

      .addCase(previewCart.pending, (state, action) => {
        state.preview.status = "loading";
        state.preview.requestId = action.meta.requestId;
        state.preview.requested = { version: state.version, keys: state.lines.map((l) => l.key) };
      })
      .addCase(previewCart.fulfilled, (state, action) => {
        if (state.preview.requestId !== action.meta.requestId || !state.preview.requested) return;
        state.preview.data = action.payload;
        state.preview.keys = state.preview.requested.keys;
        state.preview.forVersion = state.preview.requested.version;
        state.preview.status = "succeeded";
        state.preview.error = null;
      })
      .addCase(previewCart.rejected, (state, action) => {
        if (state.preview.requestId !== action.meta.requestId || !state.preview.requested) return;
        state.preview.keys = state.preview.requested.keys;
        state.preview.forVersion = state.preview.requested.version;
        state.preview.status = "failed";
        state.preview.error = action.payload ?? { message: "Could not price the cart." };
      })

      .addCase(placeOrder.pending, (state) => {
        state.checkout = { status: "loading", error: null };
      })
      .addCase(placeOrder.fulfilled, () => initialState)
      .addCase(placeOrder.rejected, (state, action) => {
        state.checkout = { status: "failed", error: action.payload ?? { message: "Checkout failed." } };
        if (action.payload?.status === 404 && /customer not found/i.test(action.payload.message)) {
          state.customerLookup = { phone: state.customer?.phone_number ?? null, status: "notFound", error: null };
          state.customer = null;
        }
      });
  },
});

export const {
  itemAdded,
  quantityChanged,
  lineRemoved,
  overrideSet,
  overrideCleared,
  paymentMethodChanged,
  notesChanged,
  customerAttached,
  customerDetached,
  cartCleared,
} = cartSlice.actions;
export default cartSlice.reducer;

// ---- Selectors -------------------------------------------------------------

export const selectCart = (state: RootState) => state.cart;

/** True when the shown prices belong to the cart as it is right now. */
export const selectPreviewFresh = (state: RootState) =>
  state.cart.preview.forVersion === state.cart.version && state.cart.preview.status === "succeeded";

/** Preview line for a cart line (may be from a slightly older cart while repricing). */
export function previewLineFor(cart: CartState, key: string): PreviewLine | undefined {
  const index = cart.preview.keys.indexOf(key);
  return index === -1 ? undefined : cart.preview.data?.items[index];
}
