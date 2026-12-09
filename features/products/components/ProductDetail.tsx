"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import DateRangeFilter from "@/components/ui/DateRangeFilter";
import EmptyState from "@/components/ui/EmptyState";
import { AlertIcon, PencilIcon, StackIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import { cn, formatCurrency, formatDate, formatDateTime } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  formatQty,
  formatSignedQty,
  isLowStock,
  MOVEMENT_TYPES,
  movementLabel,
  PRODUCTS_PATH,
} from "../productUtils";
import {
  buildMovementQuery,
  DEFAULT_MOVEMENT_FILTERS,
  fetchMovements,
  fetchProduct,
  movementFiltersChanged,
  movementPageChanged,
  selectMovements,
  selectProductEntry,
  selectProducts,
} from "../productsSlice";
import type { MovementType, Product, StockMovement } from "../types";
import DeleteProductDialog from "./DeleteProductDialog";
import { ProductTypeBadge, StockValue } from "./ProductBits";
import ProductFormModal from "./ProductFormModal";
import StockMovementModal from "./StockMovementModal";

export default function ProductDetail({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const entry = useAppSelector(selectProductEntry(id));
  const { busyIds, list } = useAppSelector(selectProducts);
  const busy = busyIds.includes(id);
  const [dialog, setDialog] = useState<"edit" | "stock" | "delete" | null>(null);

  // Refetch when anything that can change stock happens (orders, bookings, movements).
  useEffect(() => {
    dispatch(fetchProduct(id));
  }, [id, list.version, dispatch]);

  const back = (
    <Link href={PRODUCTS_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Products
    </Link>
  );

  const product = entry?.data;
  if (!product) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Product not found" : "Couldn't load this product"}
              description={notFound ? "It may have been deleted." : entry.error?.message}
              action={
                !notFound && (
                  <Button variant="secondary" onClick={() => dispatch(fetchProduct(id))}>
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

  const retail = product.product_type === "retail";
  const low = isLowStock(product);

  return (
    <>
      {back}
      <PageHeader
        title={product.name}
        description={[product.brand?.name, product.sku].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button onClick={() => setDialog("stock")} disabled={busy}>
              <StackIcon /> Stock
            </Button>
            <Button variant="secondary" onClick={() => setDialog("edit")} disabled={busy}>
              <PencilIcon /> Edit
            </Button>
            <Button variant="dangerOutline" aria-label="Delete product" disabled={busy} onClick={() => setDialog("delete")}>
              <TrashIcon />
            </Button>
          </>
        }
      />

      {retail && product.last_selling_price === null && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <p>
            No selling price yet; POS will charge cost price. Record a <span className="font-medium">Counter sale</span> under Stock
            with the price you sell it for to set it.
          </p>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className={cn("p-5", low && "border-red-200 bg-red-50/50")}>
          <p className="text-sm text-stone-500">In stock</p>
          <p className="mt-2 text-2xl font-semibold">
            <StockValue product={product} />
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {product.reorder_level > 0 ? `Reorder at ${formatQty(product.reorder_level)}` : "No reorder level set"}
          </p>
        </Card>
        <StatCard
          label="POS price"
          value={retail && product.pos_unit_price !== null ? formatCurrency(product.pos_unit_price) : "—"}
          hint={retail ? (product.last_selling_price === null ? "Cost price (no selling price yet)" : "Latest counter-sale price") : "Not sold at the POS"}
        />
        <StatCard label="Cost price" value={formatCurrency(product.cost_price)} hint="Per unit" />
        <StatCard
          label="Last restocked"
          value={product.last_restocked_at ? formatDate(product.last_restocked_at) : "Never"}
          hint={product.last_restocked_at ? formatDateTime(product.last_restocked_at) : "Record a restock under Stock"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="h-fit">
          <CardHeader title="Details" />
          <dl className="divide-y divide-stone-100 text-sm">
            <Row label="Type">
              <ProductTypeBadge type={product.product_type} />
            </Row>
            <Row label="Brand">
              {product.brand?.name ?? "—"}
              {product.brand?.contact_person && <span className="block text-xs text-stone-500">Contact: {product.brand.contact_person}</span>}
            </Row>
            <Row label="SKU">
              <span className="font-mono">{product.sku}</span>
            </Row>
            <Row label="Description">{product.description || <span className="text-stone-400">—</span>}</Row>
            <Row label="Added">{formatDate(product.created_at)}</Row>
            <Row label="Updated">{formatDateTime(product.updated_at)}</Row>
          </dl>
        </Card>
        <div className="min-w-0 xl:col-span-2">
          <MovementHistory product={product} />
        </div>
      </div>

      {dialog === "edit" && <ProductFormModal product={product} onClose={() => setDialog(null)} />}
      {dialog === "stock" && <StockMovementModal product={product} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteProductDialog product={product} onClose={() => setDialog(null)} onDeleted={() => router.push(PRODUCTS_PATH)} />
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 px-5 py-3">
      <dt className="text-stone-500">{label}</dt>
      <dd className="col-span-2 break-words text-stone-900">{children}</dd>
    </div>
  );
}

function MovementHistory({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector(selectMovements(product.id));
  const filters = entry?.filters ?? DEFAULT_MOVEMENT_FILTERS;
  const queryKey = JSON.stringify(buildMovementQuery(filters));
  const version = entry?.version ?? 0;

  useEffect(() => {
    const request = dispatch(fetchMovements(product.id));
    return () => request.abort();
  }, [product.id, queryKey, version, dispatch]);

  const columns: Column<StockMovement>[] = [
    { key: "date", header: "Date", render: (m) => <span className="whitespace-nowrap">{formatDateTime(m.created_at)}</span> },
    {
      key: "type",
      header: "Type",
      render: (m) => (
        <Badge tone={MOVEMENT_TYPES.find((t) => t.value === m.movement_type)?.tone}>{movementLabel(m.movement_type, product.product_type)}</Badge>
      ),
    },
    {
      key: "change",
      header: "Change",
      align: "right",
      render: (m) => (
        <span className={cn("font-medium tabular-nums", m.quantity_change > 0 ? "text-emerald-700" : m.quantity_change < 0 ? "text-red-600" : "")}>
          {formatSignedQty(m.quantity_change)}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      align: "right",
      render: (m) => (
        <span className="whitespace-nowrap tabular-nums text-stone-600">
          {formatQty(m.quantity_before)} → <span className="text-stone-900">{formatQty(m.quantity_after)}</span>
        </span>
      ),
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      render: (m) => (m.unit_selling_price !== null ? <span className="tabular-nums">{formatCurrency(m.unit_selling_price)}</span> : <span className="text-stone-400">—</span>),
    },
    {
      key: "reason",
      header: "Reason",
      render: (m) =>
        m.reason || m.reference ? (
          <div className="max-w-56">
            {m.reason && <p className="truncate" title={m.reason}>{m.reason}</p>}
            {m.reference && <p className="truncate text-xs text-stone-500" title={m.reference}>Ref {m.reference}</p>}
          </div>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    { key: "by", header: "By", render: (m) => <span className="text-stone-600">{m.created_by_admin?.name ?? "—"}</span> },
  ];

  const filtered = !!filters.type || filters.range.preset !== "all";

  return (
    <Card className="min-w-0">
      <CardHeader title="Stock history" description="Manual changes only. Orders and bookings adjust stock without an entry here." />
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
        <div className="w-44">
          <Select
            aria-label="Movement type"
            placeholder="All changes"
            options={MOVEMENT_TYPES.map((t) => ({ value: t.value, label: movementLabel(t.value, product.product_type) }))}
            value={filters.type}
            onChange={(e) => dispatch(movementFiltersChanged({ id: product.id, changes: { type: e.target.value as MovementType | "" } }))}
          />
        </div>
        <DateRangeFilter value={filters.range} onChange={(range) => dispatch(movementFiltersChanged({ id: product.id, changes: { range } }))} />
      </div>
      {entry?.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-red-700">
          <span>{entry.error.message}</span>
          <Button variant="secondary" size="sm" onClick={() => dispatch(fetchMovements(product.id))}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={entry?.items ?? []}
            rowKey={(m) => m.id}
            loading={!entry || entry.status === "loading" || entry.status === "idle"}
            maxHeight="32rem"
            emptyTitle={filtered ? "No changes match" : "No stock changes yet"}
            emptyDescription={filtered ? "Try another type or date range." : "Restocks, counter sales and corrections show up here."}
          />
          {entry?.pagination && (
            <Pagination
              page={entry.pagination.page}
              limit={entry.pagination.limit}
              total={entry.pagination.total}
              totalPages={entry.pagination.total_pages}
              onPageChange={(page) => dispatch(movementPageChanged({ id: product.id, page }))}
              disabled={entry.status === "loading"}
            />
          )}
        </>
      )}
    </Card>
  );
}
