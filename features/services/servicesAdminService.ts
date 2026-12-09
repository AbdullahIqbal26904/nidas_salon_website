import { api } from "@/lib/api/client";
import type { DataEnvelope, ListEnvelope } from "@/types/api";
import type {
  CreateCategoryBody,
  CreateServiceBody,
  Service,
  ServiceCategory,
  ServiceListFilters,
  ServicesTab,
  UpdateCategoryBody,
  UpdateServiceBody,
} from "./types";

const BASE = "/api/services";
const CATEGORIES = `${BASE}/categories`;
const enc = encodeURIComponent;

/** DELETE /api/services/:id: deactivates an active service, permanently deletes a deactivated one. */
export type ServiceDeleteResult =
  | (Service & { permanently_deleted: false })
  | { id: string; deleted: true; permanently_deleted: true };

export const servicesAdminService = {
  /** Active and deactivated services live on different endpoints. */
  async list(tab: ServicesTab, page: number, limit: number, filters: ServiceListFilters) {
    const params: Record<string, string | number> = { page, limit };
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") params[key] = value;
    }
    const { data } = await api.get<ListEnvelope<Service>>(tab === "active" ? BASE : `${BASE}/deactivated`, { params });
    return { items: data.data, pagination: data.pagination };
  },

  async create(body: CreateServiceBody) {
    const { data } = await api.post<DataEnvelope<Service>>(BASE, body);
    return data.data;
  },

  /** Works for active and deactivated services; `{ is_active: true }` reactivates. */
  async update(id: string, body: UpdateServiceBody) {
    const { data } = await api.put<DataEnvelope<Service>>(`${BASE}/${enc(id)}`, body);
    return data.data;
  },

  async remove(id: string) {
    const { data } = await api.delete<DataEnvelope<ServiceDeleteResult>>(`${BASE}/${enc(id)}`);
    return data.data;
  },

  // ---- Categories ----

  /** All categories (follows pagination; the list is small). */
  async listCategories() {
    const items: ServiceCategory[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data } = await api.get<ListEnvelope<ServiceCategory>>(CATEGORIES, { params: { page, limit: 100 } });
      items.push(...data.data);
      if (page >= data.pagination.total_pages) break;
    }
    return items;
  },

  async createCategory(body: CreateCategoryBody) {
    const { data } = await api.post<DataEnvelope<ServiceCategory>>(CATEGORIES, body);
    return data.data;
  },

  async updateCategory(id: string, body: UpdateCategoryBody) {
    const { data } = await api.put<DataEnvelope<ServiceCategory>>(`${CATEGORIES}/${enc(id)}`, body);
    return data.data;
  },

  async deleteCategory(id: string) {
    await api.delete(`${CATEGORIES}/${enc(id)}`);
    return id;
  },
};
