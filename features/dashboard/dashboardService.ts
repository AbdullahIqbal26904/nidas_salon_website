import { api } from "@/lib/api/client";
import type { DataEnvelope } from "@/types/api";
import type { Dashboard, DashboardQuery } from "./types";

export const dashboardService = {
  /** No query = today in Pakistan time (the server decides "today"). */
  async get(query: DashboardQuery | null, signal?: AbortSignal): Promise<Dashboard> {
    const { data } = await api.get<DataEnvelope<Dashboard>>("/api/dashboard", { params: query ?? undefined, signal });
    return data.data;
  },
};
