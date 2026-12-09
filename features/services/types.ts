export type { Service, ServiceCategory } from "@/features/catalog/types";

export type ServicesTab = "active" | "deactivated";

export interface CreateCategoryBody {
  /** 1–100, unique (case-insensitive). */
  name: string;
  description?: string;
}

/** ≥ 1 field; description "" clears it. */
export type UpdateCategoryBody = Partial<CreateCategoryBody>;

export interface CreateServiceBody {
  /** 1–150, unique (case-insensitive). */
  name: string;
  description?: string;
  /** > 0, 2 decimals. */
  price: number;
  category_id: string;
  /** Absolute http(s) URL, ≤ 500. Can't be cleared once set. */
  image_url?: string;
}

/** ≥ 1 field; description "" clears it; image_url can't be "". */
export type UpdateServiceBody = Partial<CreateServiceBody> & { is_active?: boolean };

/** Query params for the service lists. Empty values are omitted (the API rejects them). */
export interface ServiceListFilters {
  search?: string;
  category_id?: string;
  min_price?: number;
  max_price?: number;
}
