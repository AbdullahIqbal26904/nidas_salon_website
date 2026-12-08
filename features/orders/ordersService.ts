import { api } from "@/lib/api/client";
import type { CountPagination, DataEnvelope, ListEnvelope } from "@/types/api";
import type { CreateOrderBody, Order, OrderItemInput, OrderListFilters, OrderPreview, UpdateOrderBody } from "./types";

const BASE = "/api/orders";
const byId = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/**
 * Drops empty filters: the API rejects empty values instead of ignoring them.
 * Always passed through Axios `params`, so any "+" in an ISO date offset is encoded as %2B.
 */
function listParams(page: number, limit: number, filters: OrderListFilters) {
  const params: Record<string, string | number> = { page, limit };
  for (const [key, value] of Object.entries(filters)) {
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  return params;
}

export const ordersService = {
  async preview(items: OrderItemInput[]) {
    const { data } = await api.post<DataEnvelope<OrderPreview>>(`${BASE}/preview`, { items });
    return data.data;
  },

  async create(body: CreateOrderBody) {
    const { data } = await api.post<DataEnvelope<Order>>(BASE, body);
    return data.data;
  },

  async list(page: number, limit: number, filters: OrderListFilters = {}) {
    const { data } = await api.get<ListEnvelope<Order, CountPagination>>(BASE, {
      params: listParams(page, limit, filters),
    });
    return { items: data.data, pagination: data.pagination };
  },

  async get(id: string) {
    const { data } = await api.get<DataEnvelope<Order>>(byId(id));
    return data.data;
  },

  async update(id: string, body: UpdateOrderBody) {
    const { data } = await api.put<DataEnvelope<Order>>(byId(id), body);
    return data.data;
  },

  /** 204, empty body. Restores stock if the order was completed. */
  async remove(id: string) {
    await api.delete(byId(id));
  },

  /** Receipt PDF (80mm thermal). Errors are parsed from the blob by the API client. */
  async receipt(id: string) {
    const { data } = await api.get<Blob>(`/api/receipts/${encodeURIComponent(id)}`, { responseType: "blob" });
    return data;
  },
};
