"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { XIcon } from "@/components/ui/icons";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Switch from "@/components/ui/Switch";
import Textarea from "@/components/ui/Textarea";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { buildCreateDealBody, buildDealChanges, type DealFormValues } from "../dealForm";
import { DEAL_NAME_MAX, dealPricing, isoToDay, mapDealErrors, servicesTotal } from "../dealUtils";
import { createDeal, updateDeal } from "../dealsSlice";
import type { Deal } from "../types";
import ServiceMultiSelect from "./ServiceMultiSelect";

interface Picked {
  id: string;
  name: string;
  price: number;
  is_active: boolean;
}

interface DealFormModalProps {
  /** Present = edit mode. */
  deal?: Deal;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}

export default function DealFormModal({ deal, onClose, onSaved }: DealFormModalProps) {
  const isEdit = !!deal;
  const dispatch = useAppDispatch();

  const [name, setName] = useState(deal?.name ?? "");
  const [description, setDescription] = useState(deal?.description ?? "");
  const [price, setPrice] = useState(deal ? String(deal.deal_price) : "");
  const [picked, setPicked] = useState<Picked[]>(
    deal?.services.map((s) => ({ id: s.id, name: s.name, price: s.price, is_active: s.is_active })) ?? [],
  );
  const [startOn, setStartOn] = useState(!!deal?.start_date);
  const [start, setStart] = useState(isoToDay(deal?.start_date ?? null));
  const [endOn, setEndOn] = useState(!!deal?.end_date);
  const [end, setEnd] = useState(isoToDay(deal?.end_date ?? null));
  const [isActive, setIsActive] = useState(deal?.is_active ?? true);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  // Dates can't be cleared once set (the API turns null into 1970-01-01).
  const startLocked = isEdit && !!deal.start_date;
  const endLocked = isEdit && !!deal.end_date;

  const total = servicesTotal(picked);
  const priceValue = Math.round(Number(price) * 100) / 100;
  const priceValid = price.trim() !== "" && Number.isFinite(priceValue) && priceValue > 0;
  const { discountPct, savings } = dealPricing(total, priceValid ? priceValue : 0);
  const inactivePicked = picked.filter((p) => !p.is_active);
  const server = mapDealErrors(apiError);

  // Client validation (price-over-total shows live; the rest after a save attempt).
  const client = {
    name: !name.trim() ? "Name is required." : undefined,
    services: picked.length === 0 ? "Pick at least one service." : inactivePicked.length ? "Remove inactive services to save." : undefined,
    price: !priceValid ? "Enter a price above 0." : undefined,
    start: startOn && !start ? "Pick a start date." : undefined,
    end: endOn && !end ? "Pick an end date." : startOn && endOn && start && end && end < start ? "The end date must be on or after the start date." : undefined,
  };
  const priceOverTotal = priceValid && picked.length > 0 && priceValue > total;
  const errors = {
    name: (submitted ? client.name : undefined) ?? server.name,
    services: (submitted ? client.services : undefined) ?? server.services,
    price: priceOverTotal ? "The deal price can't be more than the services total." : ((submitted ? client.price : undefined) ?? server.price),
    start: (submitted ? client.start : undefined) ?? server.start,
    end: client.end && (submitted || end) ? client.end : server.end,
  };

  // ---- Build the request ----
  const ids = picked.map((p) => p.id);
  const values: DealFormValues = { name, description, price: priceValue, serviceIds: ids, startOn, start, endOn, end, isActive };
  const changes = isEdit ? buildDealChanges(deal, values) : {};
  const hasChanges = !isEdit || Object.keys(changes).length > 0;

  function toggleService(s: Picked) {
    setApiError(null);
    setPicked((list) => (list.some((p) => p.id === s.id) ? list.filter((p) => p.id !== s.id) : [...list, s]));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    if (Object.values(client).some(Boolean) || priceOverTotal || !hasChanges) return;

    setSaving(true);
    const result = isEdit
      ? await dispatch(updateDeal({ id: deal.id, changes }))
      : await dispatch(createDeal(buildCreateDealBody(values)));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      const saved = result.payload as Deal;
      dispatch(showToast(isEdit ? "Deal updated." : `Deal “${saved.name}” created.`, "success"));
      onSaved?.(saved);
      onClose();
    } else {
      setApiError((result.payload as ApiError | undefined) ?? { message: "Could not save the deal." });
    }
  }

  const bad = new Set(server.badServiceIds);

  return (
    <Modal
      open
      size="lg"
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit deal" : "New deal"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="deal-form" loading={saving} disabled={!hasChanges || priceOverTotal}>
            {isEdit ? "Save changes" : "Create deal"}
          </Button>
        </>
      }
    >
      <form id="deal-form" onSubmit={save} className="grid gap-6 md:grid-cols-2" noValidate>
        <div className="flex flex-col gap-4">
          {server.general && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {server.general}
            </p>
          )}
          <Input
            label="Name"
            value={name}
            maxLength={DEAL_NAME_MAX}
            autoFocus={!isEdit}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            hint={`${name.length}/${DEAL_NAME_MAX}`}
          />
          <Textarea label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} hint="Optional." />

          <div>
            <Input
              label="Deal price"
              type="number"
              inputMode="decimal"
              min={0.01}
              step={0.01}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              error={errors.price}
            />
            <div className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Services total</span>
                <span className="tabular-nums">{formatCurrency(total)}</span>
              </div>
              {priceValid && picked.length > 0 && !priceOverTotal && (
                <div className="mt-1 flex justify-between font-medium text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    {discountPct}% · saves {formatCurrency(savings)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <fieldset className="space-y-3 rounded-lg border border-stone-200 p-3">
            <legend className="px-1 text-sm font-medium text-stone-700">Availability</legend>
            <div className="space-y-2">
              <Switch
                checked={startOn}
                disabled={startLocked}
                onChange={setStartOn}
                label={startOn ? "Starts on" : "Starts immediately"}
              />
              {startOn && (
                <Input type="date" aria-label="Start date" value={start} max={endOn ? end || undefined : undefined} onChange={(e) => setStart(e.target.value)} error={errors.start} />
              )}
            </div>
            <div className="space-y-2">
              <Switch checked={endOn} disabled={endLocked} onChange={setEndOn} label={endOn ? "Ends on" : "No end date"} />
              {endOn && (
                <Input type="date" aria-label="End date" value={end} min={startOn ? start || undefined : undefined} onChange={(e) => setEnd(e.target.value)} error={errors.end} />
              )}
            </div>
            {(startLocked || endLocked) && (
              <p className="text-xs text-stone-500">
                Dates can&apos;t be removed once set. Pick a new date, or deactivate the deal.
              </p>
            )}
            <p className="text-xs text-stone-400">Start is the beginning of the day, end is the end of the day (local time).</p>
          </fieldset>

          <Switch
            checked={isActive}
            onChange={setIsActive}
            label="Active"
            description="Inactive deals can't be sold in orders or bookings."
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <p className="text-sm font-medium text-stone-700">
              Services <span className="font-normal text-stone-500">({picked.length} selected)</span>
            </p>
            {picked.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {picked.map((p) => {
                  const problem = !p.is_active || bad.has(p.id);
                  return (
                    <li
                      key={p.id}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 text-xs",
                        problem ? "border-red-300 bg-red-50 text-red-800" : "border-stone-200 bg-white text-stone-700",
                      )}
                    >
                      {p.name}
                      <span className="text-stone-400 tabular-nums">· {formatCurrency(p.price)}</span>
                      {problem && <span className="font-medium">· inactive</span>}
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => toggleService(p)}
                        className="ml-0.5 rounded-full p-0.5 hover:bg-stone-200"
                      >
                        <XIcon className="size-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {errors.services && <p className="mt-1.5 text-xs text-red-600">{errors.services}</p>}
          </div>
          <ServiceMultiSelect
            selectedIds={ids}
            onToggle={(s) => toggleService({ id: s.id, name: s.name, price: s.price, is_active: s.is_active })}
            listClassName="max-h-72"
          />
        </div>
      </form>
    </Modal>
  );
}
