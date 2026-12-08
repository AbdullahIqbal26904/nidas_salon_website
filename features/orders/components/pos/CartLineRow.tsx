"use client";

import CartLineItem from "@/components/pos/CartLineItem";
import { useAppDispatch } from "@/store/hooks";
import { lineRemoved, overrideCleared, overrideSet, quantityChanged, type CartLine } from "../../cartSlice";
import type { PreviewLine } from "../../types";

interface CartLineRowProps {
  line: CartLine;
  preview?: PreviewLine;
  stale: boolean;
  error?: string;
}

/** Order cart line: overrides can only lower the price. */
export default function CartLineRow({ line, preview, stale, error }: CartLineRowProps) {
  const dispatch = useAppDispatch();
  return (
    <CartLineItem
      name={line.name}
      quantity={line.quantity}
      maxQuantity={line.maxQuantity}
      pricing={
        preview && {
          unitPrice: preview.final_unit_price,
          catalogUnitPrice: preview.catalog_unit_price,
          lineTotal: preview.final_line_total,
          adjustment: -preview.discount_amount,
        }
      }
      stale={stale}
      error={error}
      override={line.override}
      allowIncrease={false}
      onQuantityChange={(quantity) => dispatch(quantityChanged({ key: line.key, quantity }))}
      onRemove={() => dispatch(lineRemoved(line.key))}
      onOverride={(price, reason) => dispatch(overrideSet({ key: line.key, price, reason }))}
      onClearOverride={() => dispatch(overrideCleared(line.key))}
    />
  );
}
