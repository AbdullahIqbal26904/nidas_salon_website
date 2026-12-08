"use client";

import Link from "next/link";
import Button from "@/components/ui/Button";
import { CheckCircleIcon, PrinterIcon } from "@/components/ui/icons";
import Modal from "@/components/ui/Modal";
import { formatCurrency } from "@/lib/utils/format";
import { orderPath, paymentLabel } from "../../constants";
import type { Order } from "../../types";
import { useReceipt } from "../../useReceipt";

export default function OrderPlacedModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const receipt = useReceipt();
  const pending = order.status === "pending";

  return (
    <Modal
      open
      onClose={onClose}
      title={pending ? "Order saved" : "Payment complete"}
      size="sm"
      footer={
        <>
          <Link
            href={orderPath(order.id)}
            className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            View order
          </Link>
          <Button onClick={onClose}>New order</Button>
        </>
      }
    >
      <div className="flex flex-col items-center py-2 text-center">
        <CheckCircleIcon className={pending ? "size-12 text-amber-500" : "size-12 text-emerald-600"} />
        <p className="mt-3 font-mono text-sm font-medium text-stone-500">{order.billing_number}</p>
        <p className="mt-1 text-3xl font-semibold text-stone-900 tabular-nums">{formatCurrency(order.final_total)}</p>
        <p className="mt-1 text-sm text-stone-500">
          {pending ? "Saved as pending: not charged yet." : `Paid by ${paymentLabel(order.payment_method)}`} · {order.customer.name}
        </p>
        <Button variant="secondary" className="mt-5" loading={receipt.busyId === order.id} onClick={() => receipt.print(order.id)}>
          {receipt.busyId !== order.id && <PrinterIcon />}
          Print receipt
        </Button>
      </div>
    </Modal>
  );
}
