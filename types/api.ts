/** Shared API types. */

export type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

export interface ApiError {
  message: string;
  status?: number;
  /** Field-level validation errors, keyed by field name. */
  errors?: Record<string, string[]>;
}

/** Pagination used by customers and catalog lists. */
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  /** 0 when total is 0. */
  total_pages: number;
}

/** Business-module envelopes: `{ success: true, data }`. */
export interface DataEnvelope<T> {
  success: true;
  data: T;
}

/** Pagination used by orders and bookings: `total_count`, and total_pages is never below 1. */
export interface CountPagination {
  page: number;
  limit: number;
  total_count: number;
  total_pages: number;
}

export interface ListEnvelope<T, P = Pagination> {
  success: true;
  data: T[];
  pagination: P;
}
