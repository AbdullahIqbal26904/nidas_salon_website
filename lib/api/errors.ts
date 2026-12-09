import axios from "axios";
import type { ApiError } from "@/types/api";

type RawFieldErrors = Array<{ field?: string; path?: string; message?: string }> | Record<string, string | string[]>;

interface ErrorBody {
  message?: string | string[];
  error?: string;
  errors?: RawFieldErrors;
}

/**
 * Accepts `[{ field, message }]` as well as `{ field: [messages] }`.
 * Entries with an empty field are form-level and returned separately.
 */
function normalizeFieldErrors(errors: RawFieldErrors | undefined) {
  const fields: Record<string, string[]> = {};
  const form: string[] = [];
  if (Array.isArray(errors)) {
    for (const e of errors) {
      if (!e.message) continue;
      // Some modules prefix fields with their request part ("body.cnic", "params.id").
      const key = (e.field ?? e.path)?.replace(/^(body|params|query)\./, "");
      if (key) (fields[key] ??= []).push(e.message);
      else form.push(e.message);
    }
  } else if (errors) {
    for (const [key, value] of Object.entries(errors)) fields[key] = Array.isArray(value) ? value : [value];
  }
  return { fields: Object.keys(fields).length ? fields : undefined, form };
}

/**
 * Turns any thrown value into a predictable ApiError. Handles both backend
 * envelopes (`{ status: "error", message }` and `{ success: false, message }`).
 */
export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return { message: "Unable to reach the server. Check your connection and try again." };
    }
    const data = (error.response.data ?? {}) as ErrorBody;
    const raw = data.message ?? data.error;
    const { fields, form } = normalizeFieldErrors(data.errors);
    // A form-level validation message ("At least one field is required…") beats the generic "Validation failed".
    const message = form.length ? form.join(" ") : Array.isArray(raw) ? raw.join(", ") : raw;
    return {
      message: message || "Something went wrong. Please try again.",
      status: error.response.status,
      errors: fields,
    };
  }
  if (error instanceof Error) return { message: error.message };
  return { message: "Something went wrong. Please try again." };
}

/** First message for a field, for inline form errors. */
export const fieldError = (error: ApiError | null | undefined, field: string) => error?.errors?.[field]?.[0];
