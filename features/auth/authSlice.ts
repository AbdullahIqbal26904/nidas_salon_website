import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { sessionEndReason, type SessionEndReason } from "@/lib/auth/session";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { authService } from "./authService";
import { isMfaChallenge, type Admin, type Credentials, type MfaVerifyInput, type Session } from "./types";

export type AuthStatus = "idle" | "checking" | "authenticated" | "unauthenticated" | "error";

interface AuthState {
  admin: Admin | null;
  expiresAt: number | null;
  status: AuthStatus;
  /** Why the last session ended; drives the login page message and redirect. */
  endReason: SessionEndReason | null;
  ending: boolean;
  /** Session restore error (e.g. backend unreachable). */
  error: ApiError | null;
  /** Login form (both the password and the MFA step). */
  loginStatus: RequestStatus;
  loginError: ApiError | null;
}

const initialState: AuthState = {
  admin: null,
  expiresAt: null,
  status: "idle",
  endReason: null,
  ending: false,
  error: null,
  loginStatus: "idle",
  loginError: null,
};

// ---- Thunks ----------------------------------------------------------------

export const fetchSession = createAppThunk("auth/fetchSession", async (_: void, { rejectWithValue }) => {
  try {
    return await authService.getSession();
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const login = createAppThunk("auth/login", async (credentials: Credentials, { rejectWithValue }) => {
  try {
    return await authService.login(credentials);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const verifyMfa = createAppThunk("auth/verifyMfa", async (input: MfaVerifyInput, { rejectWithValue }) => {
  try {
    return await authService.verifyMfa(input);
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/**
 * Ends the session for any reason (logout button, expiry timer, 401 from the API).
 * Clears the cookie server-side, then resets the whole store (see store/index.ts).
 */
export const endSession = createAppThunk(
  "auth/endSession",
  async (reason: SessionEndReason, { dispatch }) => {
    try {
      await authService.endSession();
    } catch {
      // Clearing local state is what matters; the cookie also expires on its own.
    }
    dispatch(sessionCleared(reason));
  },
  { condition: (_, { getState }) => !getState().auth.ending && getState().auth.status !== "unauthenticated" },
);

export const logout = () => endSession("logout");

// ---- Slice -----------------------------------------------------------------

function applySession(state: AuthState, session: Session) {
  state.admin = session.admin;
  state.expiresAt = session.expiresAt;
  state.status = "authenticated";
  state.endReason = null;
  state.error = null;
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /** Also resets every other slice (handled by the root reducer). */
    sessionCleared(state, action: PayloadAction<SessionEndReason>) {
      Object.assign(state, initialState, { status: "unauthenticated", endReason: action.payload });
    },
    adminUpdated(state, action: PayloadAction<Partial<Admin>>) {
      if (state.admin) Object.assign(state.admin, action.payload);
    },
    loginErrorCleared(state) {
      state.loginError = null;
      state.loginStatus = "idle";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSession.pending, (state) => {
        state.status = "checking";
        state.error = null;
      })
      .addCase(fetchSession.fulfilled, (state, action) => applySession(state, action.payload))
      .addCase(fetchSession.rejected, (state, action) => {
        const error = action.payload ?? { message: action.error.message ?? "Could not restore your session." };
        const reason = error.status ? sessionEndReason(error.status, error.message) : null;
        if (reason) {
          state.status = "unauthenticated";
          state.endReason = reason;
        } else {
          state.status = "error";
          state.error = error;
        }
      })

      .addCase(endSession.pending, (state) => {
        state.ending = true;
      })

      .addCase(login.pending, (state) => {
        state.loginStatus = "loading";
        state.loginError = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loginStatus = "succeeded";
        if (!isMfaChallenge(action.payload)) applySession(state, action.payload);
      })
      .addCase(login.rejected, (state, action) => {
        state.loginStatus = "failed";
        state.loginError = action.payload ?? { message: "Login failed. Please try again." };
      })

      .addCase(verifyMfa.pending, (state) => {
        state.loginStatus = "loading";
        state.loginError = null;
      })
      .addCase(verifyMfa.fulfilled, (state, action) => {
        state.loginStatus = "succeeded";
        applySession(state, action.payload);
      })
      .addCase(verifyMfa.rejected, (state, action) => {
        state.loginStatus = "failed";
        state.loginError = action.payload ?? { message: "Verification failed. Please try again." };
      });
  },
});

export const { sessionCleared, adminUpdated, loginErrorCleared } = authSlice.actions;
export default authSlice.reducer;

// ---- Selectors -------------------------------------------------------------

export const selectAuth = (state: RootState) => state.auth;
export const selectAdmin = (state: RootState) => state.auth.admin;

/**
 * The owner is identified by email, not role (the backend checks
 * EXPENSE_TRACKER_OWNER_EMAIL). This only hides UI; the backend enforces access.
 */
export const selectIsOwner = (state: RootState) => {
  const ownerEmail = process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim().toLowerCase();
  return !!ownerEmail && state.auth.admin?.email.toLowerCase() === ownerEmail;
};
