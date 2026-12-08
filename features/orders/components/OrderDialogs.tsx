"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { deleteOrder, updateOrder } from "../ordersSlice";
import type { Order } from "../types";

interface DialogProps {
  order: Order;
  onClose: () => void;
  onDone?: () => void;
}

/** Void an order (preferred over delete). Completed orders get their product stock back. */
export function CancelOrderDialog({ order, onClose, onDone }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);

  async function confirm() {
    setLoading(true);
    const result = await dispatch(updateOrder({ id: order.id, changes: { status: "cancelled" } }));
    setLoading(false);
    onClose();
    if (updateOrder.fulfilled.match(result)) {
      dispatch(showToast(`Order ${order.billing_number} cancelled.`, "success"));
      onDone?.();
    } else {
      dispatch(showToast(result.payload?.message ?? "Could not cancel this order.", "error"));
    }
  }

  return (
    <ConfirmDialog
      open
      title="Cancel order?"
      confirmLabel="Cancel order"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={confirm}
      message={
        <>
          Order <span className="font-medium text-stone-900">{order.billing_number}</span> will be marked as cancelled and
          won&apos;t count as income.
          {order.status === "completed" && " Products on it go back into stock."}
        </>
      }
    />
  );
}

/** Permanent delete, kept behind a confirm. */
export function DeleteOrderDialog({ order, onClose, onDone }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);

  async function confirm() {
    setLoading(true);
    const result = await dispatch(deleteOrder(order.id));
    setLoading(false);
    onClose();
    if (deleteOrder.fulfilled.match(result)) {
      dispatch(showToast(`Order ${order.billing_number} deleted.`, "success"));
      onDone?.();
    } else {
      dispatch(showToast(result.payload?.message ?? "Could not delete this order.", "error"));
    }
  }

  return (
    <ConfirmDialog
      open
      title="Delete order permanently?"
      confirmLabel="Delete"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={confirm}
      message={
        <>
          Order <span className="font-medium text-stone-900">{order.billing_number}</span> will be erased and can&apos;t be
          recovered.
          {order.status === "completed" && " Products on it go back into stock."} To keep a record, cancel it instead.
        </>
      }
    />
  );
}
