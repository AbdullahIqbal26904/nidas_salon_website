"use client";

import Link from "next/link";
import { useEffect } from "react";
import Button from "@/components/ui/Button";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { cn } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { formatQty, productPath } from "../productUtils";
import { fetchLowStock, lowStockChanged, selectProducts } from "../productsSlice";
import type { LowStockProduct } from "../types";
import { ProductTypeBadge } from "./ProductBits";

const MULTIPLIERS = [
  { value: 1, label: "At or below reorder level" },
  { value: 1.5, label: "Within 1.5×" },
  { value: 2, label: "Within 2×" },
];

/** GET /api/products/reports/low-stock. Products with reorder_level 0 never appear. */
export default function LowStockModal({ onClose, onRestock }: { onClose: () => void; onRestock: (p: LowStockProduct) => void }) {
  const dispatch = useAppDispatch();
  const { lowStock, list } = useAppSelector(selectProducts);

  useEffect(() => {
    const request = dispatch(fetchLowStock());
    return () => request.abort();
  }, [lowStock.multiplier, lowStock.page, list.version, dispatch]);

  const columns: Column<LowStockProduct>[] = [
    {
      key: "name",
      header: "Product",
      render: (p) => (
        <div className="min-w-0">
          <Link href={productPath(p.id)} onClick={onClose} className="font-medium text-stone-900 hover:underline">
            {p.name}
          </Link>
          <p className="text-xs text-stone-500">{[p.brand?.name, p.sku].filter(Boolean).join(" · ")}</p>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (p) => <ProductTypeBadge type={p.product_type} /> },
    {
      key: "stock",
      header: "Stock",
      align: "right",
      render: (p) => (
        <span className={cn("tabular-nums", p.current_stock <= p.reorder_level ? "font-medium text-red-600" : "text-amber-700")}>
          {formatQty(p.current_stock)}
        </span>
      ),
    },
    { key: "reorder", header: "Reorder at", align: "right", render: (p) => <span className="tabular-nums">{formatQty(p.reorder_level)}</span> },
    {
      key: "gap",
      header: "Short by",
      align: "right",
      render: (p) => <span className="tabular-nums">{p.stock_gap > 0 ? formatQty(p.stock_gap) : "—"}</span>,
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (p) => (
        <Button size="sm" variant="secondary" onClick={() => onRestock(p)}>
          Restock
        </Button>
      ),
    },
  ];

  return (
    <Modal open onClose={onClose} title="Low stock" size="lg">
      <div className="space-y-4">
        <div role="radiogroup" aria-label="Threshold" className="flex flex-wrap gap-1.5">
          {MULTIPLIERS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={lowStock.multiplier === m.value}
              onClick={() => dispatch(lowStockChanged({ multiplier: m.value }))}
              className={cn(
                "h-8 rounded-lg border px-3 text-sm font-medium transition-colors",
                lowStock.multiplier === m.value
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-200 bg-white text-stone-600 hover:border-stone-400",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        {lowStock.error ? (
          <p className="py-6 text-center text-sm text-red-700">{lowStock.error.message}</p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-stone-200">
            <DataTable
              columns={columns}
              rows={lowStock.items}
              rowKey={(p) => p.id}
              loading={lowStock.status === "loading" || lowStock.status === "idle"}
              maxHeight="55vh"
              emptyTitle="Nothing is running low"
              emptyDescription="Products with a reorder level of 0 are never flagged."
            />
            {lowStock.pagination && (
              <Pagination
                page={lowStock.pagination.page}
                limit={lowStock.pagination.limit}
                total={lowStock.pagination.total}
                totalPages={lowStock.pagination.total_pages}
                onPageChange={(page) => dispatch(lowStockChanged({ page }))}
                disabled={lowStock.status === "loading"}
              />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
