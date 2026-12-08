import axios, { type AxiosInstance } from "axios";
import { sessionEndReason, type SessionEndReason } from "@/lib/auth/session";
import { toApiError } from "./errors";

/**
 * Business API. Calls go to our own /api/backend proxy, which adds the Bearer
 * token from the httpOnly cookie. Use backend paths as documented, e.g.
 *   api.get("/admin/me"), api.get("/api/bookings"), api.get(`/api/receipts/${id}`, { responseType: "blob" })
 */
export const api: AxiosInstance = axios.create({
  baseURL: "/api/backend",
  headers: { Accept: "application/json" },
  timeout: 30_000,
});

/** Session endpoints (login, MFA verify, restore, logout). Errors are handled by the auth thunks. */
export const sessionApi: AxiosInstance = axios.create({
  baseURL: "/api/session",
  timeout: 20_000,
});

let onSessionEnd: (reason: SessionEndReason) => void = () => {};

/** Called once by StoreProvider so 401s can end the session without importing the store. */
export function configureApiClient(options: { onSessionEnd: (reason: SessionEndReason) => void }) {
  onSessionEnd = options.onSessionEnd;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isAxiosError(error) && error.response) {
      // Blob requests (PDF receipts) get JSON error bodies as a Blob: parse them so callers see the message.
      const data = error.response.data;
      if (typeof Blob !== "undefined" && data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await data.text());
        } catch {
          error.response.data = {};
        }
      }
      const reason = sessionEndReason(error.response.status, toApiError(error).message, error.config?.url);
      if (reason) onSessionEnd(reason);
    }
    return Promise.reject(error);
  },
);
