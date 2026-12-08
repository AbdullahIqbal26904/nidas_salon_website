"use client";

import { useState } from "react";
import CartLineItem from "@/components/pos/CartLineItem";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Spinner from "@/components/ui/Spinner";
import Textarea from "@/components/ui/Textarea";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  bookingAdvanceChanged,
  bookingDraftCleared,
  bookingLineRemoved,
  bookingNotesChanged,
  bookingOverrideCleared,
  bookingOverrideSet,
  bookingPreviewLineFor,
  bookingQuantityChanged,
  selectBookingDraft,
  selectBookingPreviewFresh,
} from "../../bookingDraftSlice";

const signed = (amount: number) => `${amount > 0 ? "+" : "−"}${formatCurrency(Math.abs(amount))}`;

interface BookingCartPanelProps {
  lineErrors: Record<string, string>;
  advanceError?: string;
  general: string | null;
  canSave: boolean;
  blocker: string | null;
  onSave: () => void;
}

export default function BookingCartPanel({ lineErrors, advanceError, general, canSave, blocker, onSave }: BookingCartPanelProps) {
  const dispatch = useAppDispatch();
  const draft = useAppSelector(selectBookingDraft);
  const fresh = useAppSelector(selectBookingPreviewFresh);
  const { lines, preview, submit } = draft;
  const [notesOpen, setNotesOpen] = useState(false);

  const pricing = lines.length > 0 && preview.forVersion !== draft.version;
  const totals = preview.data;
  const remaining = totals && preview.advanceAccepted ? totals.remaining_amount : null;

  return (
    <Card className="flex min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-stone-900">
          Booking items{" "}
          {lines.length > 0 && <span className="font-normal text-stone-500">· {lines.length} {lines.length === 1 ? "line" : "lines"}</span>}
        </h2>
        {lines.length > 0 && (
          <button onClick={() => dispatch(bookingDraftCleared())} className="text-xs font-medium text-stone-500 hover:text-red-600">
            Clear all
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-stone-500">Tap the services, deals or products being booked.</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto">
          {lines.map((line) => {
            const p = bookingPreviewLineFor(draft, line.key);
            return (
              <CartLineItem
                key={line.key}
                name={line.name}
                quantity={line.quantity}
                maxQuantity={line.maxQuantity}
                pricing={
                  p && {
                    unitPrice: p.final_unit_price,
                    catalogUnitPrice: p.catalog_unit_price,
                    lineTotal: p.final_line_total,
                    adjustment: p.adjustment_amount,
                  }
                }
                stale={!fresh}
                error={lineErrors[line.key]}
                override={line.override}
                allowIncrease
                onQuantityChange={(quantity) => dispatch(bookingQuantityChanged({ key: line.key, quantity }))}
                onRemove={() => dispatch(bookingLineRemoved(line.key))}
                onOverride={(price, reason) => dispatch(bookingOverrideSet({ key: line.key, price, reason }))}
                onClearOverride={() => dispatch(bookingOverrideCleared(line.key))}
              />
            );
          })}
        </ul>
      )}

      <div className="space-y-3 border-t border-stone-200 p-4">
        <dl className={cn("space-y-1.5 text-sm transition-opacity", pricing && "opacity-50")}>
          {!!totals?.total_adjustment && (
            <>
              <div className="flex justify-between text-stone-600">
                <dt>Catalog total</dt>
                <dd className="tabular-nums">{formatCurrency(totals.catalog_total)}</dd>
              </div>
              <div className={cn("flex justify-between", totals.total_adjustment > 0 ? "text-sky-700" : "text-amber-700")}>
                <dt>Adjustments</dt>
                <dd className="tabular-nums">{signed(totals.total_adjustment)}</dd>
              </div>
            </>
          )}
          <div className="flex items-center justify-between text-base font-semibold text-stone-900">
            <dt className="flex items-center gap-2">Total {pricing && <Spinner className="size-3.5 text-stone-400" />}</dt>
            <dd className="tabular-nums">{formatCurrency(totals?.final_total ?? 0)}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 items-start gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-stone-600">Advance received</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={0.01}
              max={totals?.final_total}
              placeholder="0"
              value={draft.advance}
              onChange={(e) => dispatch(bookingAdvanceChanged(e.target.value))}
              aria-invalid={!!advanceError}
              className={cn(
                "h-10 rounded-lg border bg-white px-3 text-sm tabular-nums focus:ring-2 focus:ring-stone-900/15 focus:outline-none",
                advanceError ? "border-red-500" : "border-stone-300 focus:border-stone-500",
              )}
            />
          </label>
          <div className={cn("rounded-lg bg-amber-50 px-3 py-1.5 transition-opacity", pricing && "opacity-50")}>
            <p className="text-xs font-medium text-amber-800">Remaining at visit</p>
            <p className="text-lg font-semibold text-amber-900 tabular-nums">{remaining === null ? "—" : formatCurrency(remaining)}</p>
          </div>
          {advanceError && <p className="col-span-2 -mt-1 text-xs text-red-600">{advanceError}</p>}
        </div>

        {notesOpen || draft.notes ? (
          <Textarea
            aria-label="Booking notes"
            placeholder="Notes (optional)"
            rows={2}
            autoFocus={notesOpen && !draft.notes}
            value={draft.notes}
            maxLength={2000}
            onChange={(e) => dispatch(bookingNotesChanged(e.target.value))}
          />
        ) : (
          <button type="button" onClick={() => setNotesOpen(true)} className="text-xs font-medium text-stone-500 hover:text-stone-900">
            + Add note
          </button>
        )}

        {general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {general}
          </p>
        )}

        <Button size="lg" className="w-full" disabled={!canSave} loading={submit.status === "loading"} onClick={onSave}>
          Save booking
        </Button>
        {blocker && <p className="text-center text-xs text-stone-500">{blocker}</p>}
      </div>
    </Card>
  );
}
