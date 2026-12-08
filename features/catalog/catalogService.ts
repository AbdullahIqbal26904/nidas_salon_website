import { api } from "@/lib/api/client";
import type { Deal, Product, Service, ServiceCategory } from "./types";

/** Catalog lists cap at 100 per page; follow pagination so nothing is silently cut off. */
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

async function fetchAll<T>(url: string, params: Record<string, string | number> = {}): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await api.get<{ data: T[]; pagination?: { total_pages?: number } }>(url, {
      params: { ...params, page, limit: PAGE_SIZE },
    });
    items.push(...data.data);
    const totalPages = data.pagination?.total_pages ?? 1;
    if (page >= totalPages || data.data.length < PAGE_SIZE) break;
  }
  return items;
}

export const catalogService = {
  /** Active services only. */
  services: () => fetchAll<Service>("/api/services"),
  serviceCategories: () => fetchAll<ServiceCategory>("/api/services/categories"),
  /** All deals, including inactive and expired; filter with isDealSellable. */
  deals: () => fetchAll<Deal>("/api/deals"),
  /** Only retail products can be sold. */
  retailProducts: () => fetchAll<Product>("/api/products", { product_type: "retail" }),
};
