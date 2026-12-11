"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import IconButton from "@/components/ui/IconButton";
import { AlertIcon, EyeIcon, PencilIcon, PlusIcon, SearchIcon, StackIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PRODUCT_TYPES, productPath } from "../productUtils";
import {
  buildProductQuery,
  fetchBrands,
  fetchLowStockCount,
  fetchProducts,
  productFiltersChanged,
  productPageChanged,
  selectProducts,
  type ProductFilters,
} from "../productsSlice";
import type { Product } from "../types";
import BrandsManager from "./BrandsManager";
import DeleteProductDialog from "./DeleteProductDialog";
import LowStockModal from "./LowStockModal";
import { PosPrice, ProductTypeBadge, StockValue } from "./ProductBits";
import ProductFormModal from "./ProductFormModal";
import StockMovementModal from "./StockMovementModal";

const TYPE_TABS: { value: ProductFilters["type"]; label: string }[] = [
  { value: "all", label: "All" },
  ...PRODUCT_TYPES.map((t) => ({ value: t.value, label: t.label })),
];

/** `initialLowStock` opens the low-stock report (e.g. from the Dashboard's "View all"). */
export default function ProductsPage({ initialLowStock = false }: { initialLowStock?: boolean }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { filters, list, brands, lowStock, busyIds } = useAppSelector(selectProducts);

  const [form, setForm] = useState<{ product?: Product } | null>(null);
  const [stockFor, setStockFor] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [brandsOpen, setBrandsOpen] = useState(false);
  const [lowOpen, setLowOpen] = useState(initialLowStock);

  const [input, setInput] = useState(filters.search);
  const debounced = useDebouncedValue(input, 300);
  useEffect(() => {
    if (debounced !== input) return;
    if (debounced.trim() !== filters.search.trim()) dispatch(productFiltersChanged({ search: debounced }));
  }, [debounced, input, filters.search, dispatch]);

  useEffect(() => {
    if (brands.status === "idle") dispatch(fetchBrands());
  }, [brands.status, dispatch]);

  const queryKey = JSON.stringify(buildProductQuery(filters));
  useEffect(() => {
    const request = dispatch(fetchProducts());
    return () => request.abort();
  }, [queryKey, list.version, dispatch]);

  useEffect(() => {
    const request = dispatch(fetchLowStockCount());
    return () => request.abort();
  }, [list.version, dispatch]);

  const filtered = !!filters.search.trim() || !!filters.brandId || filters.type !== "all";
  const loading = list.status === "loading";

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Product",
      render: (p) => (
        <div className="min-w-0">
          <p className="font-medium text-stone-900">{p.name}</p>
          <p className="font-mono text-xs text-stone-500">{p.sku}</p>
        </div>
      ),
    },
    { key: "brand", header: "Brand", render: (p) => <span className="text-stone-700">{p.brand?.name ?? "—"}</span> },
    { key: "type", header: "Type", render: (p) => <ProductTypeBadge type={p.product_type} /> },
    { key: "stock", header: "Stock", align: "right", render: (p) => <StockValue product={p} /> },
    { key: "cost", header: "Cost", align: "right", render: (p) => <span className="tabular-nums">{formatCurrency(p.cost_price)}</span> },
    { key: "pos", header: "POS price", align: "right", render: (p) => <PosPrice product={p} compact /> },
    {
      key: "actions",
      header: "",
      align: "right",
      className: "w-px",
      render: (p) => {
        const busy = busyIds.includes(p.id);
        return (
          // Row clicks open the product; the buttons shouldn't.
          <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <IconButton label="View" icon={<EyeIcon />} onClick={() => router.push(productPath(p.id))} />
            <IconButton label="Edit" icon={<PencilIcon />} disabled={busy} onClick={() => setForm({ product: p })} />
            <IconButton label="Stock" tone="success" icon={<StackIcon />} disabled={busy} onClick={() => setStockFor(p)} />
            <IconButton label="Delete" tone="danger" icon={<TrashIcon />} disabled={busy} onClick={() => setDeleting(p)} />
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        description="Retail stock, salon consumables and equipment."
        actions={
          <>
            <Button variant={lowStock.count ? "dangerOutline" : "secondary"} onClick={() => setLowOpen(true)}>
              <AlertIcon /> Low stock{lowStock.count !== null && ` (${lowStock.count})`}
            </Button>
            <Button variant="secondary" onClick={() => setBrandsOpen(true)}>
              <TagIcon /> Brands
            </Button>
            <Button onClick={() => setForm({})}>
              <PlusIcon /> Add product
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
          <div role="tablist" aria-label="Product type" className="inline-flex rounded-lg bg-stone-100 p-1">
            {TYPE_TABS.map((t) => (
              <button
                key={t.value}
                role="tab"
                aria-selected={filters.type === t.value}
                onClick={() => dispatch(productFiltersChanged({ type: t.value }))}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  filters.type === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="relative min-w-56 flex-1 sm:max-w-xs">
            <span className="sr-only">Search products</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search name or SKU…"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </label>
          <div className="w-full sm:w-52">
            <Select
              aria-label="Brand"
              placeholder="All brands"
              options={brands.items.map((b) => ({ value: b.id, label: b.name }))}
              value={filters.brandId}
              onChange={(e) => dispatch(productFiltersChanged({ brandId: e.target.value }))}
            />
          </div>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setInput("");
                dispatch(productFiltersChanged({ search: "", brandId: "", type: "all" }));
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        {list.error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-red-700">
            <span>{list.error.message}</span>
            <Button variant="secondary" size="sm" onClick={() => dispatch(fetchProducts())}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.items}
              rowKey={(p) => p.id}
              loading={loading || list.status === "idle"}
              onRowClick={(p) => router.push(productPath(p.id))}
              maxHeight="calc(100dvh - 17rem)"
              emptyTitle={filtered ? "No products match" : "No products yet"}
              emptyDescription={filtered ? "Try another search, brand or type." : "Add your first product with “Add product”."}
            />
            {list.pagination && (
              <Pagination
                page={list.pagination.page}
                limit={list.pagination.limit}
                total={list.pagination.total}
                totalPages={list.pagination.total_pages}
                onPageChange={(p) => dispatch(productPageChanged(p))}
                disabled={loading}
              />
            )}
          </>
        )}
      </Card>

      {form && (
        <ProductFormModal product={form.product} onClose={() => setForm(null)} onSaved={(p) => !form.product && router.push(productPath(p.id))} />
      )}
      {stockFor && <StockMovementModal product={stockFor} onClose={() => setStockFor(null)} />}
      {deleting && <DeleteProductDialog product={deleting} onClose={() => setDeleting(null)} />}
      {brandsOpen && <BrandsManager onClose={() => setBrandsOpen(false)} />}
      {lowOpen && (
        <LowStockModal
          onClose={() => setLowOpen(false)}
          onRestock={(p) => setStockFor(p)}
        />
      )}
    </>
  );
}
