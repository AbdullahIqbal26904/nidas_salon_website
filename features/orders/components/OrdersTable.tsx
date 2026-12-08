"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DataTable, { type Column } from "@/components/ui/DataTable";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, EyeIcon, PrinterIcon, TrashIcon } from "@/components/ui/icons";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { itemCount, orderPath, paymentLabel } from "../constants";
import type { Order } from "../types";
import { useReceipt } from "../useReceipt";
import { CancelOrderDialog, DeleteOrderDialog } from "./OrderDialogs";
import OrderStatusBadge from "./OrderStatusBadge";

interface OrdersTableProps {
  orders: Order[];
  loading?: boolean;
  /** Hide the customer column (e.g. on the customer's own page). */
  hideCustomer?: boolean;
  maxHeight?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

type Dialog = { type: "cancel" | "delete"; order: Order } | null;

export default function OrdersTable({ orders, loading, hideCustomer, maxHeight, emptyTitle, emptyDescription }: OrdersTableProps) {
  const router = useRouter();
  const receipt = useReceipt();
  const [dialog, setDialog] = useState<Dialog>(null);

  const columns: Column<Order>[] = [
    {
      key: "billing",
      header: "Billing #",
      className: "whitespace-nowrap",
      render: (o) => <span className="font-mono text-xs font-medium text-stone-900">{o.billing_number}</span>,
    },
    {
      key: "date",
      header: "Date",
      className: "whitespace-nowrap",
      render: (o) => <span className="text-stone-600">{formatDateTime(o.created_at)}</span>,
    },
    ...(hideCustomer
      ? []
      : [
          {
            key: "customer",
            header: "Customer",
            render: (o: Order) => (
              <div className="leading-tight">
                <p className="font-medium text-stone-900">{o.customer.name}</p>
                <p className="text-xs text-stone-500 tabular-nums">{o.customer.phone_number}</p>
              </div>
            ),
          },
        ]),
    {
      key: "items",
      header: "Items",
      align: "right",
      className: "hidden md:table-cell",
      render: (o) => <span className="tabular-nums">{itemCount(o.items)}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      className: "whitespace-nowrap",
      render: (o) => <span className="font-medium text-stone-900 tabular-nums">{formatCurrency(o.final_total)}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      className: "hidden lg:table-cell",
      render: (o) => <span className="text-stone-600">{paymentLabel(o.payment_method)}</span>,
    },
    { key: "status", header: "Status", render: (o) => <OrderStatusBadge status={o.status} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-44",
      render: (o) => (
        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <IconButton label="View order" icon={<EyeIcon />} onClick={() => router.push(orderPath(o.id))} />
          <IconButton
            label="Print receipt"
            icon={<PrinterIcon />}
            disabled={receipt.busyId === o.id}
            onClick={() => receipt.print(o.id)}
          />
          {o.status !== "cancelled" ? (
            <IconButton
              label="Cancel order"
              tone="danger"
              icon={<BanIcon />}
              onClick={() => setDialog({ type: "cancel", order: o })}
            />
          ) : (
            // Keeps the icon columns aligned across rows.
            <span className="size-8" aria-hidden />
          )}
          <IconButton label="Delete order" tone="danger" icon={<TrashIcon />} onClick={() => setDialog({ type: "delete", order: o })} />
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        rows={orders}
        rowKey={(o) => o.id}
        loading={loading}
        maxHeight={maxHeight}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        onRowClick={(o) => router.push(orderPath(o.id))}
      />
      {dialog?.type === "cancel" && <CancelOrderDialog order={dialog.order} onClose={() => setDialog(null)} />}
      {dialog?.type === "delete" && <DeleteOrderDialog order={dialog.order} onClose={() => setDialog(null)} />}
    </>
  );
}
