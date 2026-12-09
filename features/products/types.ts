import type { Product, ProductType } from "@/features/catalog/types";

export type { Product, ProductType };

export type MovementType = "in" | "out" | "adjustment";

export interface Brand {
  id: string;
  /** Unique case-insensitively; stored exactly as typed. */
  name: string;
  contact_person: string | null;
  created_at: string;
}

export interface StockMovement {
  id: string;
  product_id: string;
  movement_type: MovementType;
  /** Signed: + in, − out, ± adjustment. */
  quantity_change: number;
  /** Retail "out" only. */
  unit_selling_price: number | null;
  quantity_before: number;
  quantity_after: number;
  reason: string | null;
  reference: string | null;
  created_by_admin_id: string | null;
  created_at: string;
  created_by_admin: { id: string; name: string; email: string } | null;
}

export type LowStockProduct = Product & { stock_gap: number };

export interface ProductListQuery {
  page: number;
  limit: number;
  search?: string;
  brand_id?: string;
  product_type?: ProductType;
}

export interface MovementListQuery {
  page: number;
  limit: number;
  movement_type?: MovementType;
  from_date?: string;
  to_date?: string;
}

export interface CreateProductBody {
  brand_id: string;
  name: string;
  sku: string;
  product_type: ProductType;
  cost_price: number;
  description?: string;
  current_stock?: number;
  reorder_level?: number;
}

/** ≥ 1 real field. `reason` only matters when current_stock changes. */
export type UpdateProductBody = Partial<CreateProductBody> & { reason?: string };

export type CreateMovementBody =
  | { movement_type: "in"; quantity: number; reason?: string; reference?: string }
  | { movement_type: "out"; quantity: number; unit_selling_price?: number; reason?: string; reference?: string }
  | { movement_type: "adjustment"; quantity_delta: number; reason?: string; reference?: string };

export interface BrandBody {
  name: string;
  contact_person?: string;
}

export interface DeletedResult {
  id: string;
  deleted: true;
}
