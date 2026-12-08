import { combineReducers, configureStore, type UnknownAction } from "@reduxjs/toolkit";
import authReducer, { sessionCleared } from "@/features/auth/authSlice";
import mfaReducer from "@/features/mfa/mfaSlice";
import customersReducer from "@/features/customers/customersSlice";
import catalogReducer from "@/features/catalog/catalogSlice";
import ordersReducer from "@/features/orders/ordersSlice";
import cartReducer from "@/features/orders/cartSlice";
import bookingsReducer from "@/features/bookings/bookingsSlice";
import bookingDraftReducer from "@/features/bookings/bookingDraftSlice";
import uiReducer from "./slices/uiSlice";

/** Each feature registers its slice here. */
const appReducer = combineReducers({
  ui: uiReducer,
  auth: authReducer,
  mfa: mfaReducer,
  customers: customersReducer,
  catalog: catalogReducer,
  orders: ordersReducer,
  cart: cartReducer,
  bookings: bookingsReducer,
  bookingDraft: bookingDraftReducer,
});

export type RootState = ReturnType<typeof appReducer>;

/**
 * When a session ends, every feature slice is reset so the next cashier never
 * sees the previous one's data. UI state (toasts) survives so the
 * "session expired" message can still show.
 */
const rootReducer = (state: RootState | undefined, action: UnknownAction): RootState => {
  if (sessionCleared.match(action)) {
    return appReducer({ ui: state?.ui } as Partial<RootState> as RootState, action);
  }
  return appReducer(state, action);
};

/** A new store per browser session (required by Next.js App Router, see StoreProvider). */
export const makeStore = () =>
  configureStore({
    reducer: rootReducer,
    devTools: process.env.NODE_ENV !== "production",
  });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
