"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  addQty,
  buildMovement,
  emptyMovementForm,
  formatQty,
  isProductGone,
  mapMovementErrors,
  movementDelta,
  REFERENCE_MAX,
  validateMovement,
  type MovementFormValues,
} from "../productUtils";
import { addStockMovement } from "../productsSlice";
import type { MovementType, Product } from "../types";

interface StockMovementModalProps {
  product: Product;
  initialType?: MovementType;
  onClose: () => void;
}

export default function StockMovementModal({ product, initialType = "in", onClose }: StockMovementModalProps) {
  const dispatch = useAppDispatch();
  const retail = product.product_type === "retail";
  const [values, setValues] = useState<MovementFormValues>(() => emptyMovementForm(product, initialType));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  const client = validateMovement(values, product);
  const server = mapMovementErrors(apiError);
  const err = (k: keyof typeof client) => (submitted ? client[k] : undefined) ?? server.fields[k];
  const delta = movementDelta(values);
  const after = delta !== null ? addQty(product.current_stock, delta) : null;

  const set = <K extends keyof MovementFormValues>(key: K, value: MovementFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setApiError(null);
  };

  const tabs: { value: MovementType; label: string; hint: string }[] = [
    { value: "in", label: "Restock", hint: "Stock arrived from a supplier." },
    retail
      ? { value: "out", label: "Counter sale", hint: "Sold over the counter, outside an order." }
      : { value: "out", label: "Used up", hint: "Used in services or otherwise consumed." },
    { value: "adjustment", label: "Correction", hint: "Fix a miscount, or remove damaged or expired stock." },
  ];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(client).length > 0) return;
    setSaving(true);
    setApiError(null);
    const result = await dispatch(addStockMovement({ id: product.id, body: buildMovement(values, product) }));
    setSaving(false);
    if (addStockMovement.fulfilled.match(result)) {
      const p = result.payload.product;
      dispatch(showToast(`Stock updated: ${formatQty(p.current_stock)} now in stock.`, "success"));
      onClose();
      return;
    }
    const error = result.payload ?? { message: "Could not record the stock change." };
    if (isProductGone(error)) {
      dispatch(showToast("This product was already deleted.", "error"));
      onClose();
      return;
    }
    setApiError(error);
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={`Stock: ${product.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="movement-form" loading={saving}>
            Record
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={save} className="space-y-4" noValidate>
        <div role="tablist" aria-label="Kind of change" className="grid grid-cols-3 rounded-lg bg-stone-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={values.type === t.value}
              onClick={() => {
                set("type", t.value);
                setSubmitted(false);
              }}
              className={cn(
                "rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                values.type === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-stone-500">{tabs.find((t) => t.value === values.type)?.hint}</p>

        {server.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {server.general}
          </p>
        )}

        {values.type === "adjustment" && (
          <div role="radiogroup" aria-label="Direction" className="flex gap-2">
            {(["remove", "add"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={values.direction === d}
                onClick={() => set("direction", d)}
                className={cn(
                  "h-9 flex-1 rounded-lg border text-sm font-medium transition-colors",
                  values.direction === d
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-400",
                )}
              >
                {d === "remove" ? "− Remove stock" : "+ Add stock"}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Quantity"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            autoFocus
            value={values.quantity}
            onChange={(e) => set("quantity", e.target.value)}
            error={err("quantity")}
            hint="Up to 3 decimals."
          />
          {values.type === "out" && retail ? (
            <Input
              label="Unit selling price (Rs)"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={values.price}
              onChange={(e) => set("price", e.target.value)}
              error={err("price")}
              hint="Sets the POS price for this product."
            />
          ) : (
            <Input
              label={values.type === "in" ? "Supplier reference (optional)" : "Reference (optional)"}
              placeholder={values.type === "in" ? "e.g. INV-2041" : undefined}
              maxLength={REFERENCE_MAX}
              value={values.reference}
              onChange={(e) => set("reference", e.target.value)}
              error={err("reference")}
            />
          )}
        </div>

        {values.type === "out" && retail && (
          <Input
            label="Reference (optional)"
            maxLength={REFERENCE_MAX}
            value={values.reference}
            onChange={(e) => set("reference", e.target.value)}
            error={err("reference")}
          />
        )}

        <Input
          label={values.type === "adjustment" ? "Reason" : "Reason (optional)"}
          placeholder={values.type === "adjustment" ? "e.g. Damaged bottles, stock count" : values.type === "in" ? "e.g. Supplier delivery" : undefined}
          value={values.reason}
          onChange={(e) => set("reason", e.target.value)}
          error={err("reason")}
        />

        <div className="flex items-center justify-between rounded-lg bg-stone-50 px-4 py-3 text-sm">
          <span className="text-stone-500">Stock</span>
          <span className="tabular-nums">
            <span className="text-stone-700">{formatQty(product.current_stock)}</span>
            <span className="mx-2 text-stone-400">→</span>
            <span className={cn("font-semibold", after === null ? "text-stone-400" : after < 0 ? "text-red-600" : "text-stone-900")}>
              {after === null ? "?" : formatQty(after)}
            </span>
          </span>
        </div>
        {values.type === "out" && retail && product.pos_unit_price !== null && (
          <p className="text-xs text-stone-500">
            POS price now: {formatCurrency(product.pos_unit_price)}
            {product.last_selling_price === null && " (cost price; no selling price yet)"}.
          </p>
        )}
      </form>
    </Modal>
  );
}
