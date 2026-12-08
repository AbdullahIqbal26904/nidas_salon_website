import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import type { PickedItem } from "@/features/catalog/types";
import type { CustomerLookupState } from "@/features/customers/components/CustomerPicker";
import { customersService } from "@/features/customers/customersService";
import type { Customer } from "@/features/customers/types";
import { toApiError } from "@/lib/api/errors";
import { fromLocalInputValue } from "@/lib/utils/dates";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { bookingsService } from "./bookingsService";
import type { BookingItemInput, BookingItemType, BookingPreview, BookingPreviewLine } from "./types";

/** Booking cart line (own type: adjustments may go up or down). */
export interface BookingCartLine {
  key: string;
  item_type: BookingItemType;
  item_id: string;
  name: string;
  quantity: number;
  maxQuantity: number | null;
  override: { price: number; reason: string } | null;
}

interface BookingDraftState {
  customer: Customer | null;
  customerLookup: CustomerLookupState;
  lines: BookingCartLine[];
  /** <input type="datetime-local"> value for the appointment. */
  serviceAt: string;
  /** When the advance was received; null = now (at save time). */
  bookedAt: string | null;
  /** Raw advance input; empty = 0. */
  advance: string;
  notes: string;
  /** Bumped on every change that affects pricing (lines or advance). */
  version: number;
  preview: {
    data: BookingPreview | null;
    /** False when the advance had to be left out because it exceeds the total. */
    advanceAccepted: boolean;
    keys: string[];
    forVersion: number;
    status: RequestStatus;
    error: ApiError | null;
    requestId: string | null;
    requested: { version: number; keys: string[] } | null;
  };
  submit: { status: RequestStatus; error: ApiError | null };
}

const initialState: BookingDraftState = {
  customer: null,
  customerLookup: { phone: null, status: "idle", error: null },
  lines: [],
  serviceAt: "",
  bookedAt: null,
  advance: "",
  notes: "",
  version: 0,
  preview: {
    data: null,
    advanceAccepted: true,
    keys: [],
    forVersion: -1,
    status: "idle",
    error: null,
    requestId: null,
    requested: null,
  },
  submit: { status: "idle", error: null },
};

export const toBookingItems = (lines: BookingCartLine[]): BookingItemInput[] =>
  lines.map((line) => ({
    item_type: line.item_type,
    item_id: line.item_id,
    quantity: line.quantity,
    ...(line.override && { final_price: line.override.price, price_adjustment_reason: line.override.reason }),
  }));

/** Parsed advance: 0 when empty, null when not a valid amount. */
export function parseAdvance(raw: string): number | null {
  if (!raw.trim()) return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

/** Client-side checks before saving; keys match the form fields. */
export function validateBookingDraft(draft: BookingDraftState, now = new Date()) {
  const errors: { service?: string; booked?: string; advance?: string } = {};
  const service = fromLocalInputValue(draft.serviceAt);
  const booked = draft.bookedAt ? fromLocalInputValue(draft.bookedAt) : now;
  if (!service) errors.service = "Pick the appointment date and time.";
  if (draft.bookedAt && !booked) errors.booked = "Please pick a valid date and time.";
  else if (booked && booked.getTime() > now.getTime() + 60_000) errors.booked = "The advance can't be received in the future.";
  if (service && booked && service.getTime() < booked.getTime()) {
    errors.service = draft.bookedAt ? "The appointment must be after the booking time." : "The appointment can't be in the past.";
  }
  const advance = parseAdvance(draft.advance);
  if (advance === null) errors.advance = "Enter an amount of 0 or more.";
  else if (draft.preview.data && advance > draft.preview.data.final_total) errors.advance = "The advance can't be more than the booking total.";
  return errors;
}

// ---- Thunks ----------------------------------------------------------------

export const findCustomerForBooking = createAppThunk("bookingDraft/findCustomer", async (phone: string, { rejectWithValue }) => {
  try {
    return await customersService.get(phone);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

const ADVANCE_TOO_HIGH = /advance_payment cannot be greater than final_total/i;

/**
 * Server pricing incl. remaining balance. If the advance is larger than the
 * total, re-price without it so totals still show and flag the advance instead.
 */
export const previewBooking = createAppThunk("bookingDraft/preview", async (_: void, { getState, rejectWithValue }) => {
  const { lines, advance } = getState().bookingDraft;
  if (lines.length === 0) return null;
  const items = toBookingItems(lines);
  const advancePayment = parseAdvance(advance);
  try {
    if (advancePayment === null) return { data: await bookingsService.preview({ items }), advanceAccepted: false };
    return { data: await bookingsService.preview({ items, advance_payment: advancePayment }), advanceAccepted: true };
  } catch (e) {
    const error = toApiError(e);
    if (!ADVANCE_TOO_HIGH.test(error.message)) return rejectWithValue(error);
    try {
      return { data: await bookingsService.preview({ items }), advanceAccepted: false };
    } catch (retryError) {
      return rejectWithValue(toApiError(retryError));
    }
  }
});

export const saveBooking = createAppThunk("bookingDraft/save", async (_: void, { getState, rejectWithValue }) => {
  const draft = getState().bookingDraft;
  if (!draft.customer) return rejectWithValue({ message: "Attach a customer first." });
  if (draft.lines.length === 0) return rejectWithValue({ message: "Add at least one item." });
  const errors = validateBookingDraft(draft);
  const service = fromLocalInputValue(draft.serviceAt);
  const advance = parseAdvance(draft.advance);
  if (Object.keys(errors).length || !service || advance === null) {
    return rejectWithValue({ message: "Please fix the highlighted fields." });
  }
  const booked = draft.bookedAt ? fromLocalInputValue(draft.bookedAt) : null;
  try {
    return await bookingsService.create({
      phone_number: draft.customer.phone_number,
      items: toBookingItems(draft.lines),
      advance_payment: advance,
      booking_date_time: (booked ?? new Date()).toISOString(),
      service_date_time: service.toISOString(),
      ...(draft.notes.trim() && { notes: draft.notes.trim() }),
    });
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

// ---- Slice -----------------------------------------------------------------

function repriced(state: BookingDraftState) {
  state.version++;
  state.submit.error = null;
}

const bookingDraftSlice = createSlice({
  name: "bookingDraft",
  initialState,
  reducers: {
    bookingItemAdded(state, action: PayloadAction<PickedItem>) {
      const item = action.payload;
      const existing = state.lines.find((l) => l.item_type === item.item_type && l.item_id === item.item_id && !l.override);
      if (existing) {
        if (existing.maxQuantity !== null && existing.quantity >= existing.maxQuantity) return;
        existing.quantity++;
      } else {
        state.lines.push({ ...item, key: nanoid(), quantity: 1, override: null });
      }
      repriced(state);
    },
    bookingQuantityChanged(state, action: PayloadAction<{ key: string; quantity: number }>) {
      const line = state.lines.find((l) => l.key === action.payload.key);
      if (!line) return;
      let quantity = Math.max(1, Math.floor(action.payload.quantity) || 1);
      if (line.maxQuantity !== null) quantity = Math.min(quantity, Math.max(1, line.maxQuantity));
      if (quantity === line.quantity) return;
      line.quantity = quantity;
      repriced(state);
    },
    bookingLineRemoved(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter((l) => l.key !== action.payload);
      repriced(state);
    },
    bookingOverrideSet(state, action: PayloadAction<{ key: string; price: number; reason: string }>) {
      const line = state.lines.find((l) => l.key === action.payload.key);
      if (!line) return;
      line.override = { price: action.payload.price, reason: action.payload.reason };
      repriced(state);
    },
    bookingOverrideCleared(state, action: PayloadAction<string>) {
      const line = state.lines.find((l) => l.key === action.payload);
      if (!line?.override) return;
      line.override = null;
      repriced(state);
    },
    bookingAdvanceChanged(state, action: PayloadAction<string>) {
      state.advance = action.payload;
      repriced(state);
    },
    bookingServiceAtChanged(state, action: PayloadAction<string>) {
      state.serviceAt = action.payload;
      state.submit.error = null;
    },
    bookingBookedAtChanged(state, action: PayloadAction<string | null>) {
      state.bookedAt = action.payload;
      state.submit.error = null;
    },
    bookingNotesChanged(state, action: PayloadAction<string>) {
      state.notes = action.payload;
    },
    bookingCustomerAttached(state, action: PayloadAction<Customer>) {
      state.customer = action.payload;
      state.customerLookup = initialState.customerLookup;
      state.submit.error = null;
    },
    bookingCustomerDetached(state) {
      state.customer = null;
      state.customerLookup = initialState.customerLookup;
    },
    bookingDraftCleared: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(findCustomerForBooking.pending, (state, action) => {
        state.customerLookup = { phone: action.meta.arg, status: "loading", error: null };
      })
      .addCase(findCustomerForBooking.fulfilled, (state, action) => {
        if (state.customerLookup.phone !== action.meta.arg) return;
        state.customer = action.payload;
        state.customerLookup = initialState.customerLookup;
      })
      .addCase(findCustomerForBooking.rejected, (state, action) => {
        if (state.customerLookup.phone !== action.meta.arg) return;
        const notFound = action.payload?.status === 404;
        state.customerLookup.status = notFound ? "notFound" : "error";
        state.customerLookup.error = notFound ? null : (action.payload ?? { message: "Lookup failed." });
      })

      .addCase(previewBooking.pending, (state, action) => {
        state.preview.status = "loading";
        state.preview.requestId = action.meta.requestId;
        state.preview.requested = { version: state.version, keys: state.lines.map((l) => l.key) };
      })
      .addCase(previewBooking.fulfilled, (state, action) => {
        if (state.preview.requestId !== action.meta.requestId || !state.preview.requested) return;
        state.preview.data = action.payload?.data ?? null;
        state.preview.advanceAccepted = action.payload?.advanceAccepted ?? true;
        state.preview.keys = state.preview.requested.keys;
        state.preview.forVersion = state.preview.requested.version;
        state.preview.status = "succeeded";
        state.preview.error = null;
      })
      .addCase(previewBooking.rejected, (state, action) => {
        if (state.preview.requestId !== action.meta.requestId || !state.preview.requested) return;
        state.preview.keys = state.preview.requested.keys;
        state.preview.forVersion = state.preview.requested.version;
        state.preview.status = "failed";
        state.preview.error = action.payload ?? { message: "Could not price the booking." };
      })

      .addCase(saveBooking.pending, (state) => {
        state.submit = { status: "loading", error: null };
      })
      .addCase(saveBooking.fulfilled, () => initialState)
      .addCase(saveBooking.rejected, (state, action) => {
        state.submit = { status: "failed", error: action.payload ?? { message: "Could not save the booking." } };
        if (action.payload?.status === 404 && /customer not found/i.test(action.payload.message)) {
          state.customerLookup = { phone: state.customer?.phone_number ?? null, status: "notFound", error: null };
          state.customer = null;
        }
      });
  },
});

export const {
  bookingItemAdded,
  bookingQuantityChanged,
  bookingLineRemoved,
  bookingOverrideSet,
  bookingOverrideCleared,
  bookingAdvanceChanged,
  bookingServiceAtChanged,
  bookingBookedAtChanged,
  bookingNotesChanged,
  bookingCustomerAttached,
  bookingCustomerDetached,
  bookingDraftCleared,
} = bookingDraftSlice.actions;
export default bookingDraftSlice.reducer;

export const selectBookingDraft = (state: RootState) => state.bookingDraft;

export const selectBookingPreviewFresh = (state: RootState) =>
  state.bookingDraft.preview.forVersion === state.bookingDraft.version && state.bookingDraft.preview.status === "succeeded";

export function bookingPreviewLineFor(draft: BookingDraftState, key: string): BookingPreviewLine | undefined {
  const index = draft.preview.keys.indexOf(key);
  return index === -1 ? undefined : draft.preview.data?.items[index];
}

export type { BookingDraftState };
