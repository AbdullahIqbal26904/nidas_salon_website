"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { SearchIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { loadDeals, loadProducts, loadServiceCategories, loadServices, selectCatalog } from "../catalogSlice";
import { isDealSellable } from "../types";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { CatalogItemType, PickedItem } from "../types";

const TABS: { value: CatalogItemType; label: string }[] = [
  { value: "service", label: "Services" },
  { value: "deal", label: "Deals" },
  { value: "product", label: "Products" },
];

const matches = (query: string, ...fields: (string | null | undefined)[]) =>
  !query || fields.some((f) => f?.toLowerCase().includes(query));

function ItemCard({
  title,
  subtitle,
  price,
  meta,
  disabled,
  inCart,
  onClick,
}: {
  title: string;
  subtitle?: string;
  price: string;
  meta?: React.ReactNode;
  disabled?: boolean;
  inCart?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative flex min-h-24 flex-col items-start rounded-xl border bg-white p-3 text-left transition-all",
        "hover:-translate-y-px hover:border-stone-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-stone-900",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none",
        inCart ? "border-stone-900 ring-1 ring-stone-900" : "border-stone-200",
      )}
    >
      {!!inCart && (
        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-stone-900 text-[11px] font-semibold text-white">
          {inCart}
        </span>
      )}
      <span className="pr-6 text-sm leading-snug font-medium text-stone-900">{title}</span>
      {subtitle && <span className="mt-0.5 line-clamp-1 text-xs text-stone-500">{subtitle}</span>}
      <span className="mt-auto flex w-full items-end justify-between gap-2 pt-2">
        <span className="text-sm font-semibold text-stone-900 tabular-nums">{price}</span>
        {meta}
      </span>
    </button>
  );
}

interface ItemPickerProps {
  /** Current cart lines, for the "in cart" badges and stock caps. */
  lines: { item_type: CatalogItemType; item_id: string; quantity: number }[];
  onAdd: (item: PickedItem) => void;
}

/** Services / Deals / Products picker shared by the POS and new-booking screens. */
export default function ItemPicker({ lines, onAdd }: ItemPickerProps) {
  const dispatch = useAppDispatch();
  const catalog = useAppSelector(selectCatalog);
  const [tab, setTab] = useState<CatalogItemType>("service");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(loadServices());
    dispatch(loadServiceCategories());
    dispatch(loadDeals());
  }, [dispatch]);

  // Products reload whenever a sale changed stock.
  useEffect(() => {
    dispatch(loadProducts());
  }, [catalog.products.stale, dispatch]);

  const inCart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of lines) counts.set(`${l.item_type}:${l.item_id}`, (counts.get(`${l.item_type}:${l.item_id}`) ?? 0) + l.quantity);
    return counts;
  }, [lines]);

  const q = search.trim().toLowerCase();
  const collection = tab === "service" ? catalog.services : tab === "deal" ? catalog.deals : catalog.products;
  const reload = () => {
    if (tab === "service") dispatch(loadServices({ force: true }));
    else if (tab === "deal") dispatch(loadDeals({ force: true }));
    else dispatch(loadProducts({ force: true }));
  };

  let content: React.ReactNode;
  if (collection.status === "failed") {
    content = (
      <EmptyState
        title="Couldn't load items"
        description={collection.error?.message}
        action={
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  } else if (collection.status !== "succeeded" && collection.items.length === 0) {
    content = (
      <div className="flex justify-center py-16 text-stone-400">
        <Spinner />
      </div>
    );
  } else {
    let cards: React.ReactNode[] = [];
    if (tab === "service") {
      cards = catalog.services.items
        .filter((s) => (!categoryId || s.category_id === categoryId) && matches(q, s.name, s.description, s.category?.name))
        .map((s) => (
          <ItemCard
            key={s.id}
            title={s.name}
            subtitle={s.category?.name}
            price={formatCurrency(s.price)}
            inCart={inCart.get(`service:${s.id}`)}
            onClick={() => onAdd({ item_type: "service", item_id: s.id, name: s.name, maxQuantity: null })}
          />
        ));
    } else if (tab === "deal") {
      cards = catalog.deals.items
        .filter((d) => isDealSellable(d) && matches(q, d.name, d.description, ...d.services.map((s) => s.name)))
        .map((d) => (
          <ItemCard
            key={d.id}
            title={d.name}
            subtitle={d.services.map((s) => s.name).join(" + ")}
            price={formatCurrency(d.deal_price)}
            meta={d.discount_percentage > 0 && <span className="text-xs font-medium text-emerald-700">−{d.discount_percentage}%</span>}
            inCart={inCart.get(`deal:${d.id}`)}
            onClick={() => onAdd({ item_type: "deal", item_id: d.id, name: d.name, maxQuantity: null })}
          />
        ));
    } else {
      cards = catalog.products.items
        .filter((p) => p.product_type === "retail" && matches(q, p.name, p.sku, p.brand?.name))
        .map((p) => {
          const count = inCart.get(`product:${p.id}`) ?? 0;
          const out = p.current_stock <= 0;
          return (
            <ItemCard
              key={p.id}
              title={p.name}
              subtitle={[p.brand?.name, p.sku].filter(Boolean).join(" · ")}
              // What the POS charges (latest counter-sale price, else cost); the cart still prices on the server.
              price={p.pos_unit_price !== null ? formatCurrency(p.pos_unit_price) : "Priced in cart"}
              meta={
                <span className={cn("text-xs", out ? "font-medium text-red-600" : "text-stone-500")}>
                  {out ? "Out of stock" : `${p.current_stock} in stock`}
                </span>
              }
              disabled={out || count >= p.current_stock}
              inCart={count}
              onClick={() => onAdd({ item_type: "product", item_id: p.id, name: p.name, maxQuantity: p.current_stock })}
            />
          );
        });
    }
    content =
      cards.length === 0 ? (
        <EmptyState title={q ? "Nothing matches your search" : "Nothing to sell here yet"} />
      ) : (
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 xl:grid-cols-4">{cards}</div>
      );
  }

  return (
    <Card className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-stone-200 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Item type" className="inline-flex rounded-lg bg-stone-100 p-1">
            {TABS.map((t) => (
              <button
                key={t.value}
                role="tab"
                aria-selected={tab === t.value}
                onClick={() => setTab(t.value)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search items</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === "product" ? "Search name, SKU or brand…" : "Search…"}
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </label>
        </div>
        {tab === "service" && catalog.categories.items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {[{ id: null, name: "All" }, ...catalog.categories.items].map((c) => (
              <button
                key={c.id ?? "all"}
                onClick={() => setCategoryId(c.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  categoryId === c.id
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-400",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{content}</div>
    </Card>
  );
}
