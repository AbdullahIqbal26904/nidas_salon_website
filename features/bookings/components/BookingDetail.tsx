"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { BanIcon, CalendarIcon, CheckIcon, PencilIcon, PrinterIcon, TrashIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { customerPath } from "@/features/customers/components/paths";
import { ITEM_TYPE_LABELS } from "@/features/orders/constants";
import { relativeTime } from "@/lib/utils/dates";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchBooking, selectBookingEntry } from "../bookingsSlice";
import { BOOKINGS_PATH, formatAppointment, isOverdue } from "../constants";
import type { BookingLine } from "../types";
import { useBookingReceipt } from "../useBookingReceipt";
import { CancelBookingDialog, CompleteBookingDialog, DeleteBookingDialog, RescheduleDialog } from "./BookingDialogs";
import BookingStatusBadge from "./BookingStatusBadge";
import EditBookingModal from "./EditBookingModal";

const TYPE_ORDER = { service: 0, deal: 1, product: 2 } as const;
const sortLines = (lines: BookingLine[]) =>
  [...lines].sort((a, b) => TYPE_ORDER[a.item_type] - TYPE_ORDER[b.item_type] || a.item_name.localeCompare(b.item_name));

const signed = (amount: number) => `${amount > 0 ? "+" : "−"}${formatCurrency(Math.abs(amount))}`;

function Row({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex justify-between text-sm text-stone-600", className)}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

type Dialog = "edit" | "reschedule" | "complete" | "cancel" | "delete" | null;

export default function BookingDetail({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const entry = useAppSelector(selectBookingEntry(id));
  const receipt = useBookingReceipt();
  const [dialog, setDialog] = useState<Dialog>(null);

  useEffect(() => {
    dispatch(fetchBooking(id));
  }, [id, dispatch]);

  const back = (
    <Link href={BOOKINGS_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Bookings
    </Link>
  );

  const booking = entry?.data;
  if (!booking) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Booking not found" : "Couldn't load this booking"}
              description={notFound ? "It may have been deleted." : entry.error?.message}
              action={
                !notFound && (
                  <Button variant="secondary" onClick={() => dispatch(fetchBooking(id))}>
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

  const scheduled = booking.status === "scheduled";
  const overdue = isOverdue(booking);
  const close = () => setDialog(null);

  return (
    <>
      {back}
      <PageHeader
        title={booking.customer.name}
        description={`Appointment ${formatAppointment(booking.service_date_time)}`}
        actions={
          <>
            {scheduled && (
              <Button onClick={() => setDialog("complete")}>
                <CheckIcon />
                {booking.remaining_amount > 0 ? `Collect ${formatCurrency(booking.remaining_amount)}` : "Complete"}
              </Button>
            )}
            {scheduled && (
              <Button variant="secondary" onClick={() => setDialog("reschedule")}>
                <CalendarIcon />
                Reschedule
              </Button>
            )}
            <Button variant="secondary" loading={receipt.busyId === booking.id} onClick={() => receipt.print(booking.id)}>
              {receipt.busyId !== booking.id && <PrinterIcon />}
              Receipt
            </Button>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              <PencilIcon />
              Edit
            </Button>
            {scheduled && (
              <Button variant="dangerOutline" onClick={() => setDialog("cancel")}>
                <BanIcon />
                Cancel
              </Button>
            )}
            <Button variant="dangerOutline" onClick={() => setDialog("delete")} aria-label="Delete booking">
              <TrashIcon />
            </Button>
          </>
        }
      />

      {overdue && (
        <p className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          This appointment was {relativeTime(booking.service_date_time)} and is still scheduled. Complete it if the customer came, or
          reschedule / cancel it.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Items" action={<BookingStatusBadge booking={booking} />} />
          <ul className="divide-y divide-stone-100">
            {sortLines(booking.items).map((line) => {
              const adjusted = line.adjustment_amount !== 0;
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
                      {adjusted && <span className="ml-2 text-stone-400 line-through">{formatCurrency(line.catalog_unit_price)}</span>}
                    </p>
                    {adjusted && (
                      <p className={cn("mt-1 text-xs", line.adjustment_amount > 0 ? "text-sky-700" : "text-amber-700")}>
                        {signed(line.adjustment_amount)}
                        {line.price_adjustment_reason && ` · ${line.price_adjustment_reason}`}
                      </p>
                    )}
                  </div>
                  <p className="font-medium text-stone-900 tabular-nums">{formatCurrency(line.final_line_total)}</p>
                </li>
              );
            })}
          </ul>
          <div className="space-y-2 border-t border-stone-200 bg-stone-50/60 px-5 py-4">
            <Row label="Catalog total" value={formatCurrency(booking.catalog_total)} />
            {booking.total_adjustment !== 0 && <Row label="Adjustments" value={signed(booking.total_adjustment)} />}
            <Row label="Total" value={formatCurrency(booking.final_total)} className="text-base font-semibold text-stone-900" />
            <Row label="Advance" value={formatCurrency(booking.advance_payment)} />
            <Row label="Paid" value={formatCurrency(booking.paid_amount)} />
            <Row
              label="Remaining"
              value={formatCurrency(booking.remaining_amount)}
              className={cn(
                "text-base font-semibold",
                booking.remaining_amount > 0 && booking.status !== "cancelled" ? "text-amber-700" : "text-stone-900",
              )}
            />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Customer</p>
            <Link href={customerPath(booking.customer.phone_number)} className="mt-2 block font-medium text-stone-900 hover:underline">
              {booking.customer.name}
            </Link>
            <p className="text-sm text-stone-500 tabular-nums">{booking.customer.phone_number}</p>
            {booking.customer.notes && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs whitespace-pre-wrap text-amber-900">{booking.customer.notes}</p>
            )}
          </Card>
          <Card className="space-y-3 p-5">
            <Row label="Appointment" value={<span className="text-stone-900">{formatAppointment(booking.service_date_time)}</span>} />
            <Row label="Booked / advance paid" value={<span className="text-stone-900">{formatDateTime(booking.booking_date_time)}</span>} />
            <Row label="Status" value={<BookingStatusBadge booking={booking} />} />
            <Row label="Last updated" value={<span className="text-stone-900">{formatDateTime(booking.updated_at)}</span>} />
            {booking.status === "cancelled" && booking.advance_payment > 0 && (
              <p className="text-xs text-stone-500">The advance was treated as refunded.</p>
            )}
          </Card>
          <Card className="p-5">
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Notes</p>
            <p className="mt-2 text-sm whitespace-pre-wrap text-stone-900">{booking.notes || <span className="text-stone-400">No notes</span>}</p>
          </Card>
        </div>
      </div>

      {dialog === "edit" && <EditBookingModal booking={booking} onClose={close} />}
      {dialog === "reschedule" && <RescheduleDialog booking={booking} onClose={close} />}
      {dialog === "complete" && <CompleteBookingDialog booking={booking} onClose={close} />}
      {dialog === "cancel" && <CancelBookingDialog booking={booking} onClose={close} />}
      {dialog === "delete" && <DeleteBookingDialog booking={booking} onClose={close} onDone={() => router.replace(BOOKINGS_PATH)} />}
    </>
  );
}
