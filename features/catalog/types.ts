/** Read-only catalog shapes used by the POS item picker. */

export interface ServiceCategory {
  id: string;
  name: string;
  description: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category_id: string;
  category: ServiceCategory | null;
  image_url: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DealService {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category_id: string;
  category: Pick<ServiceCategory, "id" | "name" | "description"> | null;
  image_url: string;
  is_active: boolean;
}

export interface Deal {
  id: string;
  name: string;
  description: string | null;
  deal_price: number;
  discount_percentage: number;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
  services: DealService[];
}

export type ProductType = "retail" | "consumable" | "equipment";

/** No selling price here: the server prices products; show prices from the order preview. */
export interface Product {
  id: string;
  brand_id: string | null;
  name: string;
  sku: string;
  product_type: ProductType;
  description: string | null;
  cost_price: number;
  current_stock: number;
  reorder_level: number;
  max_stock_level: number | null;
  expiry_date: string | null;
  last_restocked_at: string | null;
  created_at: string;
  updated_at: string;
  brand: { id: string; name: string; contact_person: string | null } | null;
}

/** The deals endpoint returns everything; only these can be sold right now. */
export function isDealSellable(deal: Deal, now = Date.now()): boolean {
  if (!deal.is_active) return false;
  if (deal.start_date && new Date(deal.start_date).getTime() > now) return false;
  if (deal.end_date && new Date(deal.end_date).getTime() < now) return false;
  return true;
}

export type CatalogItemType = "service" | "deal" | "product";

/** What the item picker hands to a cart. */
export interface PickedItem {
  item_type: CatalogItemType;
  item_id: string;
  name: string;
  /** Stock cap for products; null = no cap. */
  maxQuantity: number | null;
}
