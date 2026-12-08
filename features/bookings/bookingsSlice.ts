import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { addDays, endOfDay, startOfDay, startOfWeek } from "@/lib/utils/dates";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, CountPagination, RequestStatus } from "@/types/api";
import { saveBooking } from "./bookingDraftSlice";
import { bookingsService } from "./bookingsService";
import type { Booking, BookingListFilters, BookingStatus, UpdateBookingBody } from "./types";

/**
 * The API sorts by created_at, not appointment time, so schedule views load a
 * large page (the API max) and sort it client-side by service_date_time.
 */
export const BOOKINGS_PAGE_SIZE = 100;
export const CUSTOMER_BOOKINGS_PAGE_SIZE = 10;

export type BookingView = "upcoming" | "overdue" | "today" | "week" | "all";

export const BOOKING_VIEWS: { value: BookingView; label: string; defaultStatus?: BookingStatus }[] = [
  { value: "upcoming", label: "Upcoming", defaultStatus: "scheduled" },
  { value: "overdue", label: "Overdue", defaultStatus: "scheduled" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "all", label: "All" },
];

export interface BookingsQuery {
  page: number;
  limit: number;
  view: BookingView;
  status?: BookingStatus;
  /** Already validated full phone (exact match). */
  phone?: string;
}

const DEFAULT_QUERY: BookingsQuery = { page: 1, limit: BOOKINGS_PAGE_SIZE, view: "all" };

/**
 * View → API filters. Bounds are exact instants (the API does not expand
 * date-only values), built from LOCAL day boundaries and evaluated at fetch time.
 */
export function buildBookingFilters(query: BookingsQuery, now = new Date()): BookingListFilters {
  const iso = (d: Date) => d.toISOString();
  const range: Pick<BookingListFilters, "service_from" | "service_to"> =
    query.view === "upcoming"
      ? { service_from: iso(now) }
      : query.view === "overdue"
        ? { service_to: iso(now) }
        : query.view === "today"
          ? { service_from: iso(startOfDay(now)), service_to: iso(endOfDay(now)) }
          : query.view === "week"
            ? { service_from: iso(startOfDay(startOfWeek(now))), service_to: iso(endOfDay(addDays(startOfWeek(now), 6))) }
            : {};
  return {
    ...range,
    ...(query.status && { status: query.status }),
    ...(query.phone && { phone_number: query.phone }),
  };
}

/** Soonest first for forward-looking views; most recent first otherwise. */
export function sortForView(bookings: Booking[], view: BookingView): Booking[] {
  const dir = view === "overdue" || view === "all" ? -1 : 1;
  return [...bookings].sort(
    (a, b) => dir * (new Date(a.service_date_time).getTime() - new Date(b.service_date_time).getTime()),
  );
}

interface BookingPage {
  items: Booking[];
  pagination: CountPagination | null;
  status: RequestStatus;
  error: ApiError | null;
  requestId: string | null;
}

interface BookingsState {
  query: BookingsQuery;
  list: BookingPage & { version: number };
  byId: Record<string, { data: Booking | null; status: RequestStatus; error: ApiError | null }>;
  byCustomer: Record<string, BookingPage & { page: number }>;
}

const emptyPage = (): BookingPage => ({ items: [], pagination: null, status: "idle", error: null, requestId: null });

const initialState: BookingsState = {
  query: DEFAULT_QUERY,
  list: { ...emptyPage(), version: 0 },
  byId: {},
  byCustomer: {},
};

// ---- Thunks ----------------------------------------------------------------

export const fetchBookings = createAppThunk("bookings/fetchList", async (_: void, { getState, rejectWithValue }) => {
  const query = getState().bookings.query;
  try {
    return await bookingsService.list(query.page, query.limit, buildBookingFilters(query));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchBooking = createAppThunk("bookings/fetchOne", async (id: string, { rejectWithValue }) => {
  try {
    return await bookingsService.get(id);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchCustomerBookings = createAppThunk(
  "bookings/fetchForCustomer",
  async ({ phone, page }: { phone: string; page: number }, { rejectWithValue }) => {
    try {
      return await bookingsService.list(page, CUSTOMER_BOOKINGS_PAGE_SIZE, { phone_number: phone });
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

/** Reschedule, take more advance, complete, cancel, reopen, notes. */
export const updateBooking = createAppThunk(
  "bookings/update",
  async ({ id, changes }: { id: string; changes: UpdateBookingBody }, { rejectWithValue }) => {
    try {
      return await bookingsService.update(id, changes);
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

export const deleteBooking = createAppThunk("bookings/delete", async (id: string, { rejectWithValue }) => {
  try {
    await bookingsService.remove(id);
    return id;
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

// ---- Slice -----------------------------------------------------------------

function cache(state: BookingsState, booking: Booking) {
  state.byId[booking.id] = { data: booking, status: "succeeded", error: null };
}

const bookingsSlice = createSlice({
  name: "bookings",
  initialState,
  reducers: {
    bookingViewChanged(state, action: PayloadAction<BookingView>) {
      state.query.view = action.payload;
      state.query.status = BOOKING_VIEWS.find((v) => v.value === action.payload)?.defaultStatus;
      state.query.page = 1;
    },
    bookingFiltersChanged(state, action: PayloadAction<Partial<Pick<BookingsQuery, "status" | "phone">>>) {
      Object.assign(state.query, action.payload);
      state.query.page = 1;
    },
    bookingPageChanged(state, action: PayloadAction<number>) {
      state.query.page = Math.max(1, action.payload);
    },
    bookingFiltersReset(state) {
      state.query = DEFAULT_QUERY;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBookings.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchBookings.fulfilled, (state, action) => {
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
      .addCase(fetchBookings.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load bookings." };
      })

      .addCase(fetchBooking.pending, (state, action) => {
        const entry = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = { data: entry?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchBooking.fulfilled, (state, action) => cache(state, action.payload))
      .addCase(fetchBooking.rejected, (state, action) => {
        state.byId[action.meta.arg] = {
          data: null,
          status: "failed",
          error: action.payload ?? { message: "Could not load this booking." },
        };
      })

      .addCase(fetchCustomerBookings.pending, (state, action) => {
        const { phone, page } = action.meta.arg;
        const prev = state.byCustomer[phone] ?? { ...emptyPage(), page };
        state.byCustomer[phone] = { ...prev, page, status: "loading", error: null, requestId: action.meta.requestId };
      })
      .addCase(fetchCustomerBookings.fulfilled, (state, action) => {
        const entry = state.byCustomer[action.meta.arg.phone];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.items = action.payload.items;
        entry.pagination = action.payload.pagination;
        entry.status = "succeeded";
      })
      .addCase(fetchCustomerBookings.rejected, (state, action) => {
        const entry = state.byCustomer[action.meta.arg.phone];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.status = "failed";
        entry.error = action.payload ?? { message: "Could not load bookings." };
      })

      .addCase(saveBooking.fulfilled, (state, action) => {
        cache(state, action.payload);
        state.list.version++;
      })
      .addCase(updateBooking.fulfilled, (state, action) => {
        const booking = action.payload;
        cache(state, booking);
        const swap = (items: Booking[]) => items.map((b) => (b.id === booking.id ? booking : b));
        state.list.items = swap(state.list.items);
        for (const entry of Object.values(state.byCustomer)) entry.items = swap(entry.items);
        // A status or time change can move it out of the current view: refetch.
        state.list.version++;
      })
      .addCase(deleteBooking.fulfilled, (state, action) => {
        const id = action.payload;
        delete state.byId[id];
        state.list.items = state.list.items.filter((b) => b.id !== id);
        for (const entry of Object.values(state.byCustomer)) entry.items = entry.items.filter((b) => b.id !== id);
        state.list.version++;
      });
  },
});

export const { bookingViewChanged, bookingFiltersChanged, bookingPageChanged, bookingFiltersReset } = bookingsSlice.actions;
export default bookingsSlice.reducer;

export const selectBookingsQuery = (state: RootState) => state.bookings.query;
export const selectBookingsList = (state: RootState) => state.bookings.list;
export const selectBookingEntry = (id: string) => (state: RootState) => state.bookings.byId[id];
export const selectCustomerBookings = (phone: string) => (state: RootState) => state.bookings.byCustomer[phone];
