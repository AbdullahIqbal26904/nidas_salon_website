import { api } from "@/lib/api/client";
import type { DataEnvelope, ListEnvelope } from "@/types/api";
import type {
  Brand,
  BrandBody,
  CreateMovementBody,
  CreateProductBody,
  DeletedResult,
  LowStockProduct,
  MovementListQuery,
  Product,
  ProductListQuery,
  StockMovement,
  UpdateProductBody,
} from "./types";

const MAX_LIMIT = 100;
const productUrl = (id: string) => `/api/products/${encodeURIComponent(id)}`;
const brandUrl = (id: string) => `/api/brands/${encodeURIComponent(id)}`;

export const productsService = {
  async list(query: ProductListQuery, signal?: AbortSignal) {
    const { data } = await api.get<ListEnvelope<Product>>("/api/products", { params: query, signal });
    return data;
  },

  async get(id: string): Promise<Product> {
    const { data } = await api.get<DataEnvelope<Product>>(productUrl(id));
    return data.data;
  },

  async create(body: CreateProductBody): Promise<Product> {
    const { data } = await api.post<DataEnvelope<Product>>("/api/products", body);
    return data.data;
  },

  async update(id: string, body: UpdateProductBody): Promise<Product> {
    const { data } = await api.put<DataEnvelope<Product>>(productUrl(id), body);
    return data.data;
  },

  async remove(id: string): Promise<DeletedResult> {
    const { data } = await api.delete<DataEnvelope<DeletedResult>>(productUrl(id));
    return data.data;
  },

  async addMovement(id: string, body: CreateMovementBody): Promise<{ movement: StockMovement; product: Product }> {
    const { data } = await api.post<DataEnvelope<{ movement: StockMovement; product: Product }>>(
      `${productUrl(id)}/stock-movements`,
      body,
    );
    return data.data;
  },

  async movements(id: string, query: MovementListQuery, signal?: AbortSignal) {
    const { data } = await api.get<ListEnvelope<StockMovement>>(`${productUrl(id)}/stock-movements`, { params: query, signal });
    return data;
  },

  async lowStock(query: { page: number; limit: number; threshold_multiplier: number }, signal?: AbortSignal) {
    const { data } = await api.get<ListEnvelope<LowStockProduct>>("/api/products/reports/low-stock", { params: query, signal });
    return data;
  },

  /** Every brand, A→Z (pages through in case there are more than 100). */
  async listAllBrands(): Promise<Brand[]> {
    const all: Brand[] = [];
    for (let page = 1; ; page++) {
      const { data } = await api.get<ListEnvelope<Brand>>("/api/brands", { params: { page, limit: MAX_LIMIT } });
      all.push(...data.data);
      if (page >= data.pagination.total_pages || data.data.length === 0) return all;
    }
  },

  async createBrand(body: BrandBody): Promise<Brand> {
    const { data } = await api.post<DataEnvelope<Brand>>("/api/brands", body);
    return data.data;
  },

  async updateBrand(id: string, body: Partial<BrandBody>): Promise<Brand> {
    const { data } = await api.put<DataEnvelope<Brand>>(brandUrl(id), body);
    return data.data;
  },

  async removeBrand(id: string): Promise<DeletedResult> {
    const { data } = await api.delete<DataEnvelope<DeletedResult>>(brandUrl(id));
    return data.data;
  },
};
