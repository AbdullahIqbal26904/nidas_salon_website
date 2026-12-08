import { createSlice, isFulfilled, isPending, isRejected } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { adminUpdated } from "@/features/auth/authSlice";
import { createAppThunk } from "@/store/hooks";
import type { ApiError, RequestStatus } from "@/types/api";
import { mfaService } from "./mfaService";
import type { MfaSetup, MfaStatus } from "./types";

interface MfaState {
  enabled: boolean | null;
  loadStatus: RequestStatus;
  /**
   * Whether an authenticator secret already exists on the server. The backend has
   * no flag for this, so it is learned from responses: null = unknown.
   */
  configured: boolean | null;
  /** Present between "setup" and "confirm". */
  pendingSetup: MfaSetup | null;
  /** Shown once after confirm, then cleared. */
  recoveryCodes: string[] | null;
  actionStatus: RequestStatus;
  error: ApiError | null;
}

const initialState: MfaState = {
  enabled: null,
  loadStatus: "idle",
  configured: null,
  pendingSetup: null,
  recoveryCodes: null,
  actionStatus: "idle",
  error: null,
};

const ALREADY_SET_UP = /already been set up/i;
const NOT_SET_UP = /not been set up|setup has not been initiated/i;

const run = <A, R>(type: string, fn: (arg: A) => Promise<R>, onSuccess?: (arg: A, result: R) => Partial<{ mfaEnabled: boolean }>) =>
  createAppThunk(type, async (arg: A, { dispatch, rejectWithValue }) => {
    try {
      const result = await fn(arg);
      const adminPatch = onSuccess?.(arg, result);
      if (adminPatch) dispatch(adminUpdated(adminPatch));
      return result;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  });

export const fetchMfaStatus = run<void, MfaStatus>("mfa/fetchStatus", () => mfaService.getStatus());
export const startMfaSetup = run<void, MfaSetup>("mfa/setup", () => mfaService.setup());
export const confirmMfa = run("mfa/confirm", (code: string) => mfaService.confirm(code), () => ({ mfaEnabled: true }));
export const disableMfa = run("mfa/disable", (code: string) => mfaService.disable(code), () => ({ mfaEnabled: false }));
export const enableMfa = run("mfa/enable", (code: string) => mfaService.enable(code), () => ({ mfaEnabled: true }));

const actionThunks = [startMfaSetup, confirmMfa, disableMfa, enableMfa] as const;

const mfaSlice = createSlice({
  name: "mfa",
  initialState,
  reducers: {
    mfaErrorCleared(state) {
      state.error = null;
    },
    mfaSetupCancelled(state) {
      state.pendingSetup = null;
      state.error = null;
    },
    recoveryCodesDismissed(state) {
      state.recoveryCodes = null;
    },
    /** Called when leaving the page so the secret and codes do not linger in memory. */
    mfaReset: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMfaStatus.pending, (state) => {
        state.loadStatus = "loading";
        state.error = null;
      })
      .addCase(fetchMfaStatus.fulfilled, (state, action) => {
        state.loadStatus = "succeeded";
        state.enabled = action.payload.mfaEnabled;
        if (action.payload.mfaEnabled) state.configured = true;
      })
      .addCase(fetchMfaStatus.rejected, (state, action) => {
        state.loadStatus = "failed";
        state.error = action.payload ?? null;
      })

      .addCase(startMfaSetup.fulfilled, (state, action) => {
        state.pendingSetup = action.payload;
      })
      .addCase(startMfaSetup.rejected, (state, action) => {
        const message = action.payload?.message ?? "";
        if (ALREADY_SET_UP.test(message)) {
          // A secret exists but MFA is off: switch the UI to "enable".
          state.configured = true;
          state.error = null;
        } else if (/already enabled/i.test(message)) {
          state.enabled = true;
          state.configured = true;
          state.error = null;
        }
      })
      .addCase(confirmMfa.fulfilled, (state, action) => {
        state.recoveryCodes = action.payload.recoveryCodes;
        state.pendingSetup = null;
        state.enabled = true;
        state.configured = true;
      })
      .addCase(confirmMfa.rejected, (state, action) => {
        if (/setup has not been initiated/i.test(action.payload?.message ?? "")) state.pendingSetup = null;
      })
      .addCase(disableMfa.fulfilled, (state) => {
        state.enabled = false;
        state.configured = true;
      })
      .addCase(enableMfa.fulfilled, (state) => {
        state.enabled = true;
      })
      .addCase(enableMfa.rejected, (state, action) => {
        if (NOT_SET_UP.test(action.payload?.message ?? "")) state.configured = false;
      })

      // Shared loading / error handling for every MFA action (matchers run after the cases above).
      .addMatcher(isPending(...actionThunks), (state) => {
        state.actionStatus = "loading";
        state.error = null;
      })
      .addMatcher(isFulfilled(...actionThunks), (state) => {
        state.actionStatus = "succeeded";
      })
      .addMatcher(isRejected(...actionThunks), (state, action) => {
        state.actionStatus = "failed";
        const message = action.payload?.message ?? "";
        // "Already set up" on setup is a state change, not an error to show.
        const handled = startMfaSetup.rejected.match(action) && (ALREADY_SET_UP.test(message) || /already enabled/i.test(message));
        state.error = handled ? null : (action.payload ?? { message: "Something went wrong." });
      });
  },
});

export const { mfaErrorCleared, mfaSetupCancelled, recoveryCodesDismissed, mfaReset } = mfaSlice.actions;
export default mfaSlice.reducer;
