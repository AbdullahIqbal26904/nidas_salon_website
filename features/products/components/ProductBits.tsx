import Badge from "@/components/ui/Badge";
import { cn, formatCurrency } from "@/lib/utils/format";
import { formatQty, isLowStock, PRODUCT_TYPES } from "../productUtils";
import type { Product, ProductType } from "../types";

export function ProductTypeBadge({ type }: { type: ProductType }) {
  const t = PRODUCT_TYPES.find((p) => p.value === type);
  return <Badge tone={t?.tone}>{t?.label ?? type}</Badge>;
}

/** Stock, red with a "Low" tag at or below the reorder level. */
export function StockValue({ product, className }: { product: Product; className?: string }) {
  const low = isLowStock(product);
  return (
    <span className={cn("inline-flex items-center gap-1.5 tabular-nums", low ? "font-medium text-red-600" : "text-stone-800", className)}>
      {formatQty(product.current_stock)}
      {low && <span className="rounded bg-red-50 px-1.5 py-px text-[11px] font-medium text-red-700">Low</span>}
    </span>
  );
}

/**
 * What the POS charges (retail only). Without a recorded selling price the POS
 * falls back to cost price, which is worth flagging.
 */
export function PosPrice({ product, compact }: { product: Product; compact?: boolean }) {
  if (product.product_type !== "retail" || product.pos_unit_price === null) return <span className="text-stone-400">—</span>;
  const noPrice = product.last_selling_price === null;
  return (
    <span className="inline-flex flex-col items-end">
      <span className={cn("tabular-nums", noPrice ? "text-amber-700" : "text-stone-900")}>{formatCurrency(product.pos_unit_price)}</span>
      {noPrice && (
        <span className="text-[11px] whitespace-nowrap text-amber-700" title="No selling price yet; POS will charge cost price.">
          {compact ? "Cost price" : "No selling price yet"}
        </span>
      )}
    </span>
  );
}
