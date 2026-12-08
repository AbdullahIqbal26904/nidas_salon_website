"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { fieldError } from "@/lib/api/errors";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { ORDER_STATUSES, PAYMENT_METHODS } from "../constants";
import { updateOrder } from "../ordersSlice";
import type { Order, OrderStatus, PaymentMethod, UpdateOrderBody } from "../types";

/** What a status change does to retail stock (mirrors the backend rules). */
function stockNote(from: OrderStatus, to: OrderStatus): string | null {
  if (from === to) return null;
  if (to === "completed") return "Completing this order deducts its products from stock and counts it as income.";
  if (from === "completed") return "Products on this order go back into stock and it stops counting as income.";
  return null;
}

/**
 * Edits status, payment and notes only. Line items are not editable here on
 * purpose: changing items re-prices the whole order at today's prices.
 */
export default function EditOrderModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [payment, setPayment] = useState<PaymentMethod>(order.payment_method);
  const [notes, setNotes] = useState(order.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const changes: UpdateOrderBody = {};
  if (status !== order.status) changes.status = status;
  if (payment !== order.payment_method) changes.payment_method = payment;
  if (notes.trim() !== (order.notes ?? "")) changes.notes = notes.trim();
  const hasChanges = Object.keys(changes).length > 0;
  const note = stockNote(order.status, status);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!hasChanges) return;
    setSaving(true);
    setError(null);
    const result = await dispatch(updateOrder({ id: order.id, changes }));
    setSaving(false);
    if (updateOrder.fulfilled.match(result)) {
      dispatch(showToast(`Order ${order.billing_number} updated.`, "success"));
      onClose();
    } else {
      setError(result.payload ?? { message: "Could not update this order." });
    }
  }

  const banner = error && !fieldError(error, "status") && !fieldError(error, "payment_method") && !fieldError(error, "notes");

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={`Edit order ${order.billing_number}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-order-form" loading={saving} disabled={!hasChanges}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-order-form" onSubmit={save} className="flex flex-col gap-4">
        {banner && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error.message}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Status"
            options={ORDER_STATUSES}
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            error={fieldError(error, "status")}
          />
          <Select
            label="Payment method"
            options={PAYMENT_METHODS}
            value={payment}
            onChange={(e) => setPayment(e.target.value as PaymentMethod)}
            error={fieldError(error, "payment_method")}
          />
        </div>
        {note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{note}</p>}
        <Textarea
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
          hint="Optional."
          error={fieldError(error, "notes")}
        />
      </form>
    </Modal>
  );
}
