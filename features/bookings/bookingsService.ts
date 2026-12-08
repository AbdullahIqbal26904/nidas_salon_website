import { api } from "@/lib/api/client";
import type { CountPagination, DataEnvelope, ListEnvelope } from "@/types/api";
import type {
  Booking,
  BookingListFilters,
  BookingPreview,
  CreateBookingBody,
  PreviewBookingBody,
  UpdateBookingBody,
} from "./types";

const BASE = "/api/bookings";
const byId = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** Empty values are dropped (the API rejects them); dates go through `params` so "+" is encoded. */
function listParams(page: number, limit: number, filters: BookingListFilters) {
  const params: Record<string, string | number> = { page, limit };
  for (const [key, value] of Object.entries(filters)) {
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  return params;
}

export const bookingsService = {
  async preview(body: PreviewBookingBody) {
    const { data } = await api.post<DataEnvelope<BookingPreview>>(`${BASE}/preview`, body);
    return data.data;
  },

  async create(body: CreateBookingBody) {
    const { data } = await api.post<DataEnvelope<Booking>>(BASE, body);
    return data.data;
  },

  /** Ordered by created_at (newest first) on the server; sort by service time on the client. */
  async list(page: number, limit: number, filters: BookingListFilters = {}) {
    const { data } = await api.get<ListEnvelope<Booking, CountPagination>>(BASE, {
      params: listParams(page, limit, filters),
    });
    return { items: data.data, pagination: data.pagination };
  },

  async get(id: string) {
    const { data } = await api.get<DataEnvelope<Booking>>(byId(id));
    return data.data;
  },

  async update(id: string, body: UpdateBookingBody) {
    const { data } = await api.put<DataEnvelope<Booking>>(byId(id), body);
    return data.data;
  },

  /** 204, empty body. Permanent. */
  async remove(id: string) {
    await api.delete(byId(id));
  },

  /** Booking receipt PDF (80mm thermal). */
  async receipt(id: string) {
    const { data } = await api.get<Blob>(`${byId(id)}/receipt`, { responseType: "blob" });
    return data;
  },
};
