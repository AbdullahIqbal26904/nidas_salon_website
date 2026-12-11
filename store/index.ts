import { combineReducers, configureStore, type UnknownAction } from "@reduxjs/toolkit";
import authReducer, { sessionCleared } from "@/features/auth/authSlice";
import mfaReducer from "@/features/mfa/mfaSlice";
import customersReducer from "@/features/customers/customersSlice";
import catalogReducer from "@/features/catalog/catalogSlice";
import ordersReducer from "@/features/orders/ordersSlice";
import cartReducer from "@/features/orders/cartSlice";
import bookingsReducer from "@/features/bookings/bookingsSlice";
import bookingDraftReducer from "@/features/bookings/bookingDraftSlice";
import dealsReducer from "@/features/deals/dealsSlice";
import servicesReducer from "@/features/services/servicesSlice";
import employeesReducer from "@/features/employees/employeesSlice";
import incomeReducer from "@/features/income/incomeSlice";
import expensesReducer from "@/features/expenses/expensesSlice";
import productsReducer from "@/features/products/productsSlice";
import dashboardReducer from "@/features/dashboard/dashboardSlice";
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
  deals: dealsReducer,
  services: servicesReducer,
  employees: employeesReducer,
  income: incomeReducer,
  expenses: expensesReducer,
  products: productsReducer,
  dashboard: dashboardReducer,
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
    devTools: process.env.NODE_ENV !== "production" && {
      // The owner password must never show up in logs or tooling.
      actionSanitizer: <A,>(action: A): A =>
        (action as { type?: string }).type === "income/ownerPasswordEntered"
          ? ({ ...action, payload: "[redacted]" } as A)
          : action,
      stateSanitizer: <S,>(state: S): S => {
        const s = state as RootState;
        return s.income?.ownerPassword
          ? ({ ...s, income: { ...s.income, ownerPassword: "[redacted]" } } as S)
          : state;
      },
    },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
