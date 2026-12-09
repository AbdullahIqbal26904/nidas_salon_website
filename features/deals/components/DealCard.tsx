"use client";

import Link from "next/link";
import Badge from "@/components/ui/Badge";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, CheckIcon, PencilIcon } from "@/components/ui/icons";
import { formatCurrency } from "@/lib/utils/format";
import { dealPath, dealPricing, formatDealWindow, hasInactiveService, servicesTotal } from "../dealUtils";
import type { Deal } from "../types";
import DealStatusBadge from "./DealStatusBadge";

const VISIBLE_SERVICES = 3;

interface DealCardProps {
  deal: Deal;
  now: number;
  onEdit: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
}

export default function DealCard({ deal, now, onEdit, onDeactivate, onReactivate }: DealCardProps) {
  const total = servicesTotal(deal.services);
  // Computed from current service prices: the stored percentage can be stale.
  const { discountPct } = dealPricing(total, deal.deal_price);
  const extra = deal.services.length - VISIBLE_SERVICES;

  return (
    <article className="group relative flex flex-col rounded-xl border border-stone-200 bg-white p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold text-stone-900">
          {/* Whole-card link; action buttons sit above it. */}
          <Link href={dealPath(deal.id)} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
            {deal.name}
          </Link>
        </h3>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <DealStatusBadge deal={deal} now={now} />
          {hasInactiveService(deal) && <Badge tone="danger">Inactive service</Badge>}
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {deal.services.slice(0, VISIBLE_SERVICES).map((s) => (
          <li
            key={s.id}
            className={s.is_active ? "rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700" : "rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700 line-through"}
          >
            {s.name}
          </li>
        ))}
        {extra > 0 && <li className="rounded-full px-1.5 py-0.5 text-xs text-stone-500">+{extra} more</li>}
      </ul>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          {total > deal.deal_price && <p className="text-xs text-stone-400 line-through tabular-nums">{formatCurrency(total)}</p>}
          <p className="text-xl font-semibold text-stone-900 tabular-nums">{formatCurrency(deal.deal_price)}</p>
        </div>
        {discountPct > 0 && (
          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-sm font-semibold text-emerald-700">Save {discountPct}%</span>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
        <p className="text-xs text-stone-500">{formatDealWindow(deal)}</p>
        <div className="relative z-10 flex gap-2">
          <IconButton label="Edit deal" icon={<PencilIcon />} onClick={onEdit} />
          {deal.is_active ? (
            <IconButton label="Deactivate deal" tone="danger" icon={<BanIcon />} onClick={onDeactivate} />
          ) : (
            <IconButton label="Reactivate deal" tone="success" icon={<CheckIcon />} onClick={onReactivate} />
          )}
        </div>
      </div>
    </article>
  );
}
