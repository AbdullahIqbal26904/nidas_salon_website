export type { Deal, DealService } from "@/features/catalog/types";

export type DealStatus = "active" | "scheduled" | "expired" | "inactive";

export interface CreateDealBody {
  /** Trimmed, 1–150 (the server 500s above 150, so the form enforces it). */
  name: string;
  description?: string;
  /** > 0 and <= the sum of the selected services' prices. */
  deal_price: number;
  /** ISO; omit for "starts immediately". Never null (null becomes 1970-01-01). */
  start_date?: string;
  /** ISO; omit for "no end". Never null, never date-only. */
  end_date?: string;
  is_active?: boolean;
  /** >= 1, no duplicates, all active. */
  service_ids: string[];
}

/** Changed fields only. `service_ids` replaces the full list. */
export type UpdateDealBody = Partial<CreateDealBody>;
