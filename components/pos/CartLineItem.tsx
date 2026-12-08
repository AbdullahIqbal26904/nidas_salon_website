"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { MinusIcon, PlusIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import { cn, formatCurrency } from "@/lib/utils/format";

/** Server-calculated numbers for one line, normalized across orders and bookings. */
export interface LinePricing {
  unitPrice: number;
  catalogUnitPrice: number;
  lineTotal: number;
  /** Signed: negative = discount, positive = surcharge. */
  adjustment: number;
}

export interface CartLineItemProps {
  name: string;
  quantity: number;
  maxQuantity: number | null;
  pricing?: LinePricing;
  /** Prices are being recalculated for a newer cart. */
  stale: boolean;
  error?: string;
  override: { price: number; reason: string } | null;
  /** Orders only allow lowering the price; bookings allow raising it too. */
  allowIncrease: boolean;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  onOverride: (price: number, reason: string) => void;
  onClearOverride: () => void;
}

const signed = (amount: number) => `${amount > 0 ? "+" : "−"}${formatCurrency(Math.abs(amount))}`;

function AdjustPrice({
  catalogPrice,
  allowIncrease,
  onApply,
  onCancel,
}: {
  catalogPrice: number;
  allowIncrease: boolean;
  onApply: (price: number, reason: string) => void;
  onCancel: () => void;
}) {
  const [price, setPrice] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const value = Math.round(Number(price) * 100) / 100;
    if (!price || !Number.isFinite(value) || value <= 0) return setError("Enter a price above 0.");
    if (!allowIncrease && value > catalogPrice)
      return setError(`Can't be more than the catalog price (${formatCurrency(catalogPrice)}).`);
    if (value === catalogPrice) return setError("That's the catalog price. Change it, or cancel.");
    if (!reason.trim()) return setError("A reason is required for a price change.");
    onApply(value, reason.trim());
  }

  return (
    <form onSubmit={apply} className="mt-3 space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
      <div className="flex gap-2">
        <label className="w-32 shrink-0">
          <span className="text-xs font-medium text-stone-600">Unit price</span>
          <input
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            max={allowIncrease ? undefined : catalogPrice}
            autoFocus
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              setError(null);
            }}
            placeholder={String(catalogPrice)}
            className="mt-1 h-9 w-full rounded-md border border-stone-300 bg-white px-2 text-sm tabular-nums focus:border-stone-500 focus:outline-none"
          />
        </label>
        <label className="min-w-0 flex-1">
          <span className="text-xs font-medium text-stone-600">Reason</span>
          <input
            value={reason}
            maxLength={500}
            onChange={(e) => {
              setReason(e.target.value);
              setError(null);
            }}
            placeholder={allowIncrease ? "e.g. Early booking, Extra length" : "e.g. Regular customer"}
            className="mt-1 h-9 w-full rounded-md border border-stone-300 bg-white px-2 text-sm focus:border-stone-500 focus:outline-none"
          />
        </label>
      </div>
      <p className="text-xs text-stone-500">
        Catalog price {formatCurrency(catalogPrice)}
        {allowIncrease ? " · lower for a discount, higher for a surcharge." : " · can only be lowered."}
      </p>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm">
          Apply
        </Button>
      </div>
    </form>
  );
}

/** One cart line: name, total, quantity stepper, price adjustment and remove. */
export default function CartLineItem({
  name,
  quantity,
  maxQuantity,
  pricing,
  stale,
  error,
  override,
  allowIncrease,
  onQuantityChange,
  onRemove,
  onOverride,
  onClearOverride,
}: CartLineItemProps) {
  const [adjusting, setAdjusting] = useState(false);
  const atMax = maxQuantity !== null && quantity >= maxQuantity;
  const adjusted = !!pricing && pricing.adjustment !== 0;

  return (
    <li className={cn("px-4 py-2.5", error && "bg-red-50/60")}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium text-stone-900" title={name}>
          {name}
        </p>
        <p className={cn("shrink-0 text-sm font-semibold text-stone-900 tabular-nums transition-opacity", stale && "opacity-50")}>
          {pricing ? (
            formatCurrency(pricing.lineTotal)
          ) : (
            <span className="inline-block h-3.5 w-14 animate-pulse rounded bg-stone-200 align-middle" />
          )}
        </p>
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        <div className="inline-flex items-center rounded-md border border-stone-200">
          <button
            type="button"
            aria-label={`Decrease ${name}`}
            disabled={quantity <= 1}
            onClick={() => onQuantityChange(quantity - 1)}
            className="flex size-7 items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-40"
          >
            <MinusIcon className="size-3.5" />
          </button>
          <span className="w-7 text-center text-sm font-medium tabular-nums" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            aria-label={`Increase ${name}`}
            disabled={atMax}
            title={atMax ? "No more in stock" : undefined}
            onClick={() => onQuantityChange(quantity + 1)}
            className="flex size-7 items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-40"
          >
            <PlusIcon className="size-3.5" />
          </button>
        </div>

        <p className={cn("min-w-0 flex-1 truncate text-xs text-stone-500 tabular-nums transition-opacity", stale && "opacity-50")}>
          {pricing && (
            <>
              × {formatCurrency(pricing.unitPrice)}
              {adjusted && <span className="ml-1 text-stone-400 line-through">{formatCurrency(pricing.catalogUnitPrice)}</span>}
            </>
          )}
        </p>

        {!override && (
          <button
            type="button"
            disabled={!pricing}
            aria-label={`Adjust price of ${name}`}
            title="Adjust price"
            aria-expanded={adjusting}
            onClick={() => setAdjusting((v) => !v)}
            className={cn(
              "flex size-7 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40",
              adjusting && "bg-stone-100 text-stone-900",
            )}
          >
            <TagIcon className="size-4" />
          </button>
        )}
        <button
          type="button"
          aria-label={`Remove ${name}`}
          title="Remove"
          onClick={onRemove}
          className="flex size-7 items-center justify-center rounded-md text-stone-400 hover:bg-red-50 hover:text-red-600"
        >
          <TrashIcon className="size-4" />
        </button>
      </div>

      {override && (
        <div
          className={cn(
            "mt-1.5 flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs",
            pricing && pricing.adjustment > 0 ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-800",
          )}
        >
          <span className="min-w-0 truncate">
            <TagIcon className="mr-1 inline size-3.5 align-[-2px]" />
            {adjusted && `${signed(pricing.adjustment)} · `}
            {override.reason}
          </span>
          <button type="button" onClick={onClearOverride} className="shrink-0 font-medium hover:underline">
            Remove
          </button>
        </div>
      )}
      {adjusting && pricing && !override && (
        <AdjustPrice
          catalogPrice={pricing.catalogUnitPrice}
          allowIncrease={allowIncrease}
          onApply={(price, reason) => {
            onOverride(price, reason);
            setAdjusting(false);
          }}
          onCancel={() => setAdjusting(false)}
        />
      )}
      {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </li>
  );
}
