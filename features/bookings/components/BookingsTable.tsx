"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DataTable, { type Column } from "@/components/ui/DataTable";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, CalendarIcon, CheckIcon, EyeIcon, PrinterIcon, TrashIcon } from "@/components/ui/icons";
import { itemCount } from "@/features/orders/constants";
import { useNow } from "@/lib/hooks/useNow";
import { relativeTime } from "@/lib/utils/dates";
import { cn, formatCurrency } from "@/lib/utils/format";
import { bookingPath, formatAppointment, isOverdue } from "../constants";
import type { Booking } from "../types";
import { useBookingReceipt } from "../useBookingReceipt";
import { CancelBookingDialog, CompleteBookingDialog, DeleteBookingDialog, RescheduleDialog } from "./BookingDialogs";
import BookingStatusBadge from "./BookingStatusBadge";

interface BookingsTableProps {
  bookings: Booking[];
  loading?: boolean;
  hideCustomer?: boolean;
  maxHeight?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

type Dialog = { type: "reschedule" | "complete" | "cancel" | "delete"; booking: Booking } | null;

/** Keeps icon columns aligned when an action does not apply. */
const Slot = () => <span className="size-8" aria-hidden />;

export default function BookingsTable({ bookings, loading, hideCustomer, maxHeight, emptyTitle, emptyDescription }: BookingsTableProps) {
  const router = useRouter();
  const receipt = useBookingReceipt();
  const [dialog, setDialog] = useState<Dialog>(null);
  // Re-render every 30s so "in 20 min" and overdue highlighting stay current.
  const now = useNow();

  const columns: Column<Booking>[] = [
    {
      key: "when",
      header: "Appointment",
      className: "whitespace-nowrap",
      render: (b) => {
        const overdue = isOverdue(b, now);
        return (
          <div className="leading-tight">
            <p className={cn("font-medium", overdue ? "text-red-700" : "text-stone-900")}>{formatAppointment(b.service_date_time)}</p>
            {b.status === "scheduled" && (
              <p className={cn("text-xs", overdue ? "text-red-600" : "text-stone-500")}>{relativeTime(b.service_date_time, new Date(now))}</p>
            )}
          </div>
        );
      },
    },
    ...(hideCustomer
      ? []
      : [
          {
            key: "customer",
            header: "Customer",
            render: (b: Booking) => (
              <div className="leading-tight">
                <p className="font-medium text-stone-900">{b.customer.name}</p>
                <p className="text-xs text-stone-500 tabular-nums">{b.customer.phone_number}</p>
              </div>
            ),
          },
        ]),
    {
      key: "items",
      header: "Items",
      align: "right",
      className: "hidden xl:table-cell",
      render: (b) => <span className="tabular-nums">{itemCount(b.items)}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      className: "whitespace-nowrap",
      render: (b) => <span className="font-medium text-stone-900 tabular-nums">{formatCurrency(b.final_total)}</span>,
    },
    {
      key: "advance",
      header: "Advance",
      align: "right",
      className: "hidden md:table-cell whitespace-nowrap",
      render: (b) => <span className="text-stone-600 tabular-nums">{formatCurrency(b.advance_payment)}</span>,
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "right",
      className: "whitespace-nowrap",
      render: (b) =>
        b.remaining_amount > 0 && b.status !== "cancelled" ? (
          <span className="font-medium text-amber-700 tabular-nums">{formatCurrency(b.remaining_amount)}</span>
        ) : (
          <span className="text-stone-400 tabular-nums">{formatCurrency(b.remaining_amount)}</span>
        ),
    },
    { key: "status", header: "Status", render: (b) => <BookingStatusBadge booking={b} now={now} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-60",
      render: (b) => {
        const scheduled = b.status === "scheduled";
        return (
          <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            <IconButton label="View booking" icon={<EyeIcon />} onClick={() => router.push(bookingPath(b.id))} />
            {scheduled ? (
              <IconButton label="Reschedule" icon={<CalendarIcon />} onClick={() => setDialog({ type: "reschedule", booking: b })} />
            ) : (
              <Slot />
            )}
            {scheduled ? (
              <IconButton
                label={b.remaining_amount > 0 ? `Collect ${formatCurrency(b.remaining_amount)} & complete` : "Complete"}
                icon={<CheckIcon />}
                tone="success"
                onClick={() => setDialog({ type: "complete", booking: b })}
              />
            ) : (
              <Slot />
            )}
            <IconButton
              label="Print receipt"
              icon={<PrinterIcon />}
              disabled={receipt.busyId === b.id}
              onClick={() => receipt.print(b.id)}
            />
            {scheduled ? (
              <IconButton label="Cancel booking" tone="danger" icon={<BanIcon />} onClick={() => setDialog({ type: "cancel", booking: b })} />
            ) : (
              <Slot />
            )}
            <IconButton label="Delete booking" tone="danger" icon={<TrashIcon />} onClick={() => setDialog({ type: "delete", booking: b })} />
          </div>
        );
      },
    },
  ];

  const close = () => setDialog(null);

  return (
    <>
      <DataTable
        columns={columns}
        rows={bookings}
        rowKey={(b) => b.id}
        loading={loading}
        maxHeight={maxHeight}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        onRowClick={(b) => router.push(bookingPath(b.id))}
      />
      {dialog?.type === "reschedule" && <RescheduleDialog booking={dialog.booking} onClose={close} />}
      {dialog?.type === "complete" && <CompleteBookingDialog booking={dialog.booking} onClose={close} />}
      {dialog?.type === "cancel" && <CancelBookingDialog booking={dialog.booking} onClose={close} />}
      {dialog?.type === "delete" && <DeleteBookingDialog booking={dialog.booking} onClose={close} />}
    </>
  );
}
