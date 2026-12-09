"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { BanIcon, CheckIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import { useNow } from "@/lib/hooks/useNow";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { DEALS_PATH, dealPricing, formatDealWindow, hasInactiveService, servicesTotal } from "../dealUtils";
import { addDealServices, fetchDeal, removeDealService, selectDealEntry } from "../dealsSlice";
import type { Deal } from "../types";
import { DeactivateDealDialog, useReactivateDeal } from "./DealActions";
import DealFormModal from "./DealFormModal";
import DealStatusBadge from "./DealStatusBadge";
import ServiceMultiSelect from "./ServiceMultiSelect";

/** Quick add via POST /deals/:id/services (already-linked services are hidden). */
function AddServicesModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [picked, setPicked] = useState<{ id: string; price: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const newTotal = servicesTotal(deal.services) + servicesTotal(picked);
  const { discountPct } = dealPricing(newTotal, deal.deal_price);

  async function save() {
    setSaving(true);
    const result = await dispatch(addDealServices({ id: deal.id, serviceIds: picked.map((p) => p.id) }));
    setSaving(false);
    if (addDealServices.fulfilled.match(result)) {
      dispatch(showToast(`${picked.length} ${picked.length === 1 ? "service" : "services"} added.`, "success"));
      onClose();
    } else {
      dispatch(showToast(result.payload?.message ?? "Could not add services.", "error"));
    }
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={`Add services to ${deal.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving} disabled={picked.length === 0}>
            Add {picked.length || ""}
          </Button>
        </>
      }
    >
      <ServiceMultiSelect
        selectedIds={picked.map((p) => p.id)}
        excludeIds={deal.services.map((s) => s.id)}
        onToggle={(s) =>
          setPicked((list) => (list.some((p) => p.id === s.id) ? list.filter((p) => p.id !== s.id) : [...list, { id: s.id, price: s.price }]))
        }
      />
      {picked.length > 0 && (
        <p className="mt-3 text-sm text-stone-600">
          New services total <span className="font-medium text-stone-900 tabular-nums">{formatCurrency(newTotal)}</span> · discount
          becomes <span className="font-medium text-emerald-700">{discountPct}%</span>
        </p>
      )}
    </Modal>
  );
}

export default function DealDetail({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector(selectDealEntry(id));
  const now = useNow(60_000);
  const reactivate = useReactivateDeal();
  const [dialog, setDialog] = useState<"edit" | "deactivate" | "add" | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchDeal(id));
  }, [id, dispatch]);

  const back = (
    <Link href={DEALS_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Deals
    </Link>
  );

  const deal = entry?.data;
  if (!deal) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Deal not found" : "Couldn't load this deal"}
              description={notFound ? undefined : entry.error?.message}
              action={
                !notFound && (
                  <Button variant="secondary" onClick={() => dispatch(fetchDeal(id))}>
                    Try again
                  </Button>
                )
              }
            />
          </Card>
        </>
      );
    }
    return (
      <div className="flex justify-center py-20 text-stone-400">
        <Spinner />
      </div>
    );
  }

  const total = servicesTotal(deal.services);
  const { discountPct, savings } = dealPricing(total, deal.deal_price);
  const storedStale = Math.abs(discountPct - deal.discount_percentage) > 0.01;
  const inactive = hasInactiveService(deal);

  async function remove(serviceId: string) {
    setRemovingId(serviceId);
    const result = await dispatch(removeDealService({ id: deal!.id, serviceId }));
    setRemovingId(null);
    if (removeDealService.fulfilled.match(result)) dispatch(showToast("Service removed.", "success"));
    else {
      const message = result.payload?.message ?? "Could not remove the service.";
      dispatch(showToast(/deal_price cannot be greater/i.test(message) ? "Lower the deal price first." : message, "error"));
      if (result.payload?.status === 404) dispatch(fetchDeal(deal!.id));
    }
  }

  return (
    <>
      {back}
      <PageHeader
        title={deal.name}
        description={deal.description ?? undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              <PencilIcon />
              Edit
            </Button>
            {deal.is_active ? (
              <Button variant="dangerOutline" onClick={() => setDialog("deactivate")}>
                <BanIcon />
                Deactivate
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => reactivate(deal)}>
                <CheckIcon />
                Reactivate
              </Button>
            )}
          </>
        }
      />

      {inactive && (
        <p className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          A linked service has been deactivated. Every change to this deal will fail until you remove it below.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Services"
            description={`${deal.services.length} in this deal`}
            action={
              <Button size="sm" variant="secondary" onClick={() => setDialog("add")}>
                <PlusIcon />
                Add
              </Button>
            }
          />
          <ul className="divide-y divide-stone-100">
            {deal.services.map((s) => {
              const last = deal.services.length === 1;
              const wouldExceed = total - s.price < deal.deal_price;
              const blocked = last
                ? "A deal needs at least one service. Deactivate the deal instead."
                : wouldExceed
                  ? "Lower the deal price first: it would be more than the remaining services total."
                  : null;
              return (
                <li key={s.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-stone-900">{s.name}</p>
                      {!s.is_active && <Badge tone="danger">Inactive</Badge>}
                    </div>
                    {s.category && <p className="text-xs text-stone-500">{s.category.name}</p>}
                  </div>
                  <p className="text-sm text-stone-700 tabular-nums">{formatCurrency(s.price)}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${s.name}`}
                    title={blocked ?? `Remove ${s.name}`}
                    disabled={!!blocked || removingId !== null}
                    loading={removingId === s.id}
                    onClick={() => remove(s.id)}
                    className="text-stone-400 hover:bg-red-50 hover:text-red-600"
                  >
                    {removingId !== s.id && <TrashIcon />}
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Price</p>
              <DealStatusBadge deal={deal} now={now} />
            </div>
            {total > deal.deal_price && <p className="mt-3 text-sm text-stone-400 line-through tabular-nums">{formatCurrency(total)}</p>}
            <p className="text-3xl font-semibold text-stone-900 tabular-nums">{formatCurrency(deal.deal_price)}</p>
            {discountPct > 0 && (
              <p className="mt-2 text-sm font-medium text-emerald-700">
                Save {discountPct}% ({formatCurrency(savings)})
              </p>
            )}
            {storedStale && (
              <p className="mt-2 text-xs text-stone-500">
                Service prices changed since this deal was saved (stored discount {deal.discount_percentage}%). It updates on the next edit.
              </p>
            )}
          </Card>
          <Card className="space-y-3 p-5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-stone-500">Available</span>
              <span className="text-right text-stone-900">{formatDealWindow(deal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Created</span>
              <span className="text-stone-900">{formatDateTime(deal.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Last updated</span>
              <span className="text-stone-900">{formatDateTime(deal.updated_at)}</span>
            </div>
          </Card>
        </div>
      </div>

      {dialog === "edit" && <DealFormModal deal={deal} onClose={() => setDialog(null)} />}
      {dialog === "deactivate" && <DeactivateDealDialog deal={deal} onClose={() => setDialog(null)} />}
      {dialog === "add" && <AddServicesModal deal={deal} onClose={() => setDialog(null)} />}
    </>
  );
}
