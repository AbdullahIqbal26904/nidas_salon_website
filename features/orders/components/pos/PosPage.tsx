"use client";

import { useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import ItemPicker from "@/features/catalog/components/ItemPicker";
import { findCustomerForCart, itemAdded, previewCart, selectCart } from "../../cartSlice";
import type { Order } from "../../types";
import CartPanel from "./CartPanel";
import CustomerPanel from "./CustomerPanel";
import OrderPlacedModal from "./OrderPlacedModal";

/** New order screen: picker on the left, customer + cart on the right. */
export default function PosPage({ initialPhone }: { initialPhone?: string }) {
  const dispatch = useAppDispatch();
  const cart = useAppSelector(selectCart);
  const [placed, setPlaced] = useState<Order | null>(null);

  // Server pricing: re-preview 300ms after the cart stops changing.
  const debouncedVersion = useDebouncedValue(cart.version, 300);
  useEffect(() => {
    dispatch(previewCart());
  }, [debouncedVersion, dispatch]);

  // "New order" from a customer profile pre-attaches that customer (phone used exactly as stored).
  const attachedFromLink = useRef(false);
  useEffect(() => {
    if (!initialPhone || attachedFromLink.current) return;
    attachedFromLink.current = true;
    if (cart.customer?.phone_number !== initialPhone) dispatch(findCustomerForCart(initialPhone));
  }, [initialPhone, cart.customer, dispatch]);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">New order</h1>
        <p className="mt-1 text-sm text-stone-500">Prices are calculated by the server as you build the cart.</p>
      </div>

      <div className="grid gap-6 lg:h-[calc(100dvh-12rem)] lg:grid-cols-[minmax(0,1fr)_400px]">
        <ItemPicker lines={cart.lines} onAdd={(item) => dispatch(itemAdded(item))} />
        <div className="flex min-h-0 flex-col gap-4">
          <CustomerPanel />
          <CartPanel
            onPlaced={(order) => {
              setPlaced(order);
              dispatch(showToast(`Order ${order.billing_number} ${order.status === "pending" ? "saved" : "completed"}.`, "success"));
            }}
          />
        </div>
      </div>

      {placed && <OrderPlacedModal order={placed} onClose={() => setPlaced(null)} />}
    </>
  );
}
