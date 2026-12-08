"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { BanIcon, PencilIcon, PrinterIcon, TrashIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { customerPath } from "@/features/customers/components/paths";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ITEM_TYPE_LABELS, ORDERS_PATH, paymentLabel } from "../constants";
import { fetchOrder, selectOrderEntry } from "../ordersSlice";
import type { ItemType, OrderLine } from "../types";
import { useReceipt } from "../useReceipt";
import EditOrderModal from "./EditOrderModal";
import { CancelOrderDialog, DeleteOrderDialog } from "./OrderDialogs";
import OrderStatusBadge from "./OrderStatusBadge";

const TYPE_ORDER: Record<ItemType, number> = { service: 0, deal: 1, product: 2 };
// The API does not guarantee line order: group by type, then name.
const sortLines = (lines: OrderLine[]) =>
  [...lines].sort((a, b) => TYPE_ORDER[a.item_type] - TYPE_ORDER[b.item_type] || a.item_name.localeCompare(b.item_name));

function Row({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between text-base font-semibold text-stone-900" : "flex justify-between text-sm text-stone-600"}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

export default function OrderDetail({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const entry = useAppSelector(selectOrderEntry(id));
  const receipt = useReceipt();
  const [dialog, setDialog] = useState<"edit" | "cancel" | "delete" | null>(null);

  useEffect(() => {
    dispatch(fetchOrder(id));
  }, [id, dispatch]);

  const back = (
    <Link href={ORDERS_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Orders
    </Link>
  );

  const order = entry?.data;
  if (!order) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Order not found" : "Couldn't load this order"}
              description={notFound ? "It may have been deleted." : entry.error?.message}
              action={
                !notFound && (
                  <Button variant="secondary" onClick={() => dispatch(fetchOrder(id))}>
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

  return (
    <>
      {back}
      <PageHeader
        title={order.billing_number}
        description={`Sold ${formatDateTime(order.created_at)}`}
        actions={
          <>
            <Button variant="secondary" loading={receipt.busyId === order.id} onClick={() => receipt.print(order.id)}>
              {receipt.busyId !== order.id && <PrinterIcon />}
              Print receipt
            </Button>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              <PencilIcon />
              Edit
            </Button>
            {order.status !== "cancelled" && (
              <Button variant="dangerOutline" onClick={() => setDialog("cancel")}>
                <BanIcon />
                Cancel order
              </Button>
            )}
            <Button variant="dangerOutline" onClick={() => setDialog("delete")}>
              <TrashIcon />
              Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Items" action={<OrderStatusBadge status={order.status} />} />
          <ul className="divide-y divide-stone-100">
            {sortLines(order.items).map((line) => {
              const discounted = line.discount_amount > 0;
              return (
                <li key={line.id} className="flex gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-stone-900">{line.item_name}</p>
                      <Badge>{ITEM_TYPE_LABELS[line.item_type]}</Badge>
                    </div>
                    {line.services_in_deal && line.services_in_deal.length > 0 && (
                      <p className="mt-1 text-xs text-stone-500">Includes {line.services_in_deal.map((s) => s.name).join(", ")}</p>
                    )}
                    <p className="mt-1 text-sm text-stone-500 tabular-nums">
                      {line.quantity} × {formatCurrency(line.final_unit_price)}
                      {discounted && <span className="ml-2 text-stone-400 line-through">{formatCurrency(line.catalog_unit_price)}</span>}
                    </p>
                    {discounted && (
                      <p className="mt-1 text-xs text-amber-700">
                        −{formatCurrency(line.discount_amount)}
                        {line.discount_reason && ` · ${line.discount_reason}`}
                      </p>
                    )}
                  </div>
                  <p className="font-medium text-stone-900 tabular-nums">{formatCurrency(line.final_line_total)}</p>
                </li>
              );
            })}
          </ul>
          <div className="space-y-2 border-t border-stone-200 bg-stone-50/60 px-5 py-4">
            <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
            {order.total_discount > 0 && <Row label="Discount" value={`−${formatCurrency(order.total_discount)}`} />}
            <Row label="Total" value={formatCurrency(order.final_total)} strong />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Customer</p>
            <Link href={customerPath(order.customer.phone_number)} className="mt-2 block font-medium text-stone-900 hover:underline">
              {order.customer.name}
            </Link>
            <p className="text-sm text-stone-500 tabular-nums">{order.customer.phone_number}</p>
          </Card>
          <Card className="space-y-3 p-5">
            <div className="flex justify-between text-sm">
              <span className="text-stone-500">Payment</span>
              <span className="font-medium text-stone-900">{paymentLabel(order.payment_method)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-stone-500">Status</span>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-stone-500">Last updated</span>
              <span className="text-stone-900">{formatDateTime(order.updated_at)}</span>
            </div>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Notes</p>
            <p className="mt-2 text-sm whitespace-pre-wrap text-stone-900">{order.notes || <span className="text-stone-400">No notes</span>}</p>
          </Card>
        </div>
      </div>

      {dialog === "edit" && <EditOrderModal order={order} onClose={() => setDialog(null)} />}
      {dialog === "cancel" && <CancelOrderDialog order={order} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteOrderDialog order={order} onClose={() => setDialog(null)} onDone={() => router.replace(ORDERS_PATH)} />
      )}
    </>
  );
}
