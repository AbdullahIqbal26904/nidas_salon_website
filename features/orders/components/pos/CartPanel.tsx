"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import Textarea from "@/components/ui/Textarea";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { Order } from "../../types";
import { mapCartErrors } from "@/features/catalog/lineErrors";
import {
  cartCleared,
  notesChanged,
  paymentMethodChanged,
  placeOrder,
  previewLineFor,
  selectCart,
  selectPreviewFresh,
} from "../../cartSlice";
import { PAYMENT_METHODS } from "../../constants";
import CartLineRow from "./CartLineRow";

export default function CartPanel({ onPlaced }: { onPlaced: (order: Order) => void }) {
  const dispatch = useAppDispatch();
  const cart = useAppSelector(selectCart);
  const fresh = useAppSelector(selectPreviewFresh);
  const { lines, preview, checkout } = cart;
  const [notesOpen, setNotesOpen] = useState(false);
  const showNotes = notesOpen || cart.notes.length > 0;

  const pricing = lines.length > 0 && !fresh && preview.forVersion !== cart.version;
  // Show checkout errors first; preview errors only when they describe the current cart.
  const previewError = preview.forVersion === cart.version ? preview.error : null;
  const errors = mapCartErrors(checkout.error ?? previewError, lines);

  const totals = preview.data;
  const canSubmit = !!cart.customer && lines.length > 0 && fresh && !previewError && checkout.status !== "loading";
  const blocker = !cart.customer
    ? "Attach a customer to continue."
    : lines.length === 0
      ? "Add items to the order."
      : previewError
        ? "Fix the highlighted items to continue."
        : null;

  async function submit(status?: "pending") {
    const result = await dispatch(placeOrder({ status }));
    if (placeOrder.fulfilled.match(result)) onPlaced(result.payload);
  }

  return (
    <Card className="flex min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-stone-900">
          Cart {lines.length > 0 && <span className="font-normal text-stone-500">· {lines.length} {lines.length === 1 ? "line" : "lines"}</span>}
        </h2>
        {lines.length > 0 && (
          <button onClick={() => dispatch(cartCleared())} className="text-xs font-medium text-stone-500 hover:text-red-600">
            Clear all
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-stone-500">Tap a service, deal or product to add it.</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto">
          {lines.map((line) => (
            <CartLineRow
              key={line.key}
              line={line}
              preview={previewLineFor(cart, line.key)}
              stale={!fresh}
              error={errors.lines[line.key]}
            />
          ))}
        </ul>
      )}

      <div className="space-y-3 border-t border-stone-200 p-4">
        <dl className={cn("space-y-1.5 text-sm transition-opacity", pricing && "opacity-50")}>
          <div className="flex justify-between text-stone-600">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatCurrency(totals?.subtotal ?? 0)}</dd>
          </div>
          {!!totals?.total_discount && (
            <div className="flex justify-between text-amber-700">
              <dt>Discount</dt>
              <dd className="tabular-nums">−{formatCurrency(totals.total_discount)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between pt-1 text-lg font-semibold text-stone-900">
            <dt className="flex items-center gap-2">
              Total {pricing && <Spinner className="size-3.5 text-stone-400" />}
            </dt>
            <dd className="tabular-nums">{formatCurrency(totals?.final_total ?? 0)}</dd>
          </div>
        </dl>

        <fieldset>
          <legend className="sr-only">Payment method</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={cart.payment_method === m.value}
                onClick={() => dispatch(paymentMethodChanged(m.value))}
                className={cn(
                  "h-8 rounded-lg border text-xs font-medium transition-colors",
                  cart.payment_method === m.value
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-white text-stone-700 hover:border-stone-400",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </fieldset>

        {showNotes ? (
          <Textarea
            aria-label="Order notes"
            placeholder="Notes (optional)"
            rows={2}
            autoFocus={notesOpen && !cart.notes}
            value={cart.notes}
            maxLength={2000}
            onChange={(e) => dispatch(notesChanged(e.target.value))}
          />
        ) : (
          <button type="button" onClick={() => setNotesOpen(true)} className="text-xs font-medium text-stone-500 hover:text-stone-900">
            + Add note
          </button>
        )}

        {errors.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.general}
          </p>
        )}

        <div className="space-y-2">
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="lg"
              className="px-4"
              disabled={!canSubmit}
              title="Save without charging; stock is not deducted"
              onClick={() => submit("pending")}
            >
              Save pending
            </Button>
            <Button
              size="lg"
              className="flex-1"
              disabled={!canSubmit}
              loading={checkout.status === "loading"}
              onClick={() => submit()}
            >
              Checkout {totals && fresh ? formatCurrency(totals.final_total) : ""}
            </Button>
          </div>
          {blocker && <p className="text-center text-xs text-stone-500">{blocker}</p>}
        </div>
      </div>
    </Card>
  );
}
