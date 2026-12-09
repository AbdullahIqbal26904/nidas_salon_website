import { catalogService } from "@/features/catalog/catalogService";
import { api } from "@/lib/api/client";
import type { DataEnvelope } from "@/types/api";
import type { CreateDealBody, Deal, UpdateDealBody } from "./types";

const BASE = "/api/deals";
const byId = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export const dealsService = {
  /** Every deal (active, inactive, expired), all pages. Filtering happens on the client. */
  listAll: () => catalogService.deals(),

  async get(id: string) {
    const { data } = await api.get<DataEnvelope<Deal>>(byId(id));
    return data.data;
  },

  async create(body: CreateDealBody) {
    const { data } = await api.post<DataEnvelope<Deal>>(BASE, body);
    return data.data;
  },

  async update(id: string, body: UpdateDealBody) {
    const { data } = await api.put<DataEnvelope<Deal>>(byId(id), body);
    return data.data;
  },

  /** Soft delete: returns the deal with is_active false. */
  async deactivate(id: string) {
    const { data } = await api.delete<DataEnvelope<Deal>>(byId(id));
    return data.data;
  },

  /** Already-linked services are skipped by the server. */
  async addServices(id: string, serviceIds: string[]) {
    const { data } = await api.post<DataEnvelope<Deal>>(`${byId(id)}/services`, { service_ids: serviceIds });
    return data.data;
  },

  async removeService(id: string, serviceId: string) {
    const { data } = await api.delete<DataEnvelope<Deal>>(`${byId(id)}/services/${encodeURIComponent(serviceId)}`);
    return data.data;
  },
};
