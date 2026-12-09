"use client";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { isProductGone, isProductInUse, PRODUCT_IN_USE_MESSAGE } from "../productUtils";
import { deleteProduct } from "../productsSlice";
import type { Product } from "../types";

/** Deletes only work for products with no stock history or sales; the 409 is expected and explained. */
export default function DeleteProductDialog({ product, onClose, onDeleted }: { product: Product; onClose: () => void; onDeleted?: () => void }) {
  const dispatch = useAppDispatch();
  const busy = useAppSelector((s) => s.products.busyIds.includes(product.id));

  async function confirm() {
    const result = await dispatch(deleteProduct(product.id));
    onClose();
    if (deleteProduct.fulfilled.match(result)) {
      dispatch(showToast(`“${product.name}” deleted.`, "success"));
      onDeleted?.();
    } else if (isProductInUse(result.payload)) dispatch(showToast(PRODUCT_IN_USE_MESSAGE, "error"));
    else if (isProductGone(result.payload)) {
      dispatch(showToast("This product was already deleted.", "error"));
      onDeleted?.();
    } else dispatch(showToast(result.payload?.message ?? "Could not delete the product.", "error"));
  }

  return (
    <ConfirmDialog
      open
      title="Delete product?"
      confirmLabel="Delete"
      destructive
      loading={busy}
      onCancel={onClose}
      onConfirm={confirm}
      message={
        <>
          <span className="font-medium text-stone-900">{product.name}</span> will be deleted. Only products that were never restocked,
          sold or adjusted can be deleted; anything with stock history or sales stays.
        </>
      }
    />
  );
}
