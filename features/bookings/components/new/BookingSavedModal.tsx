"use client";

import Link from "next/link";
import Button from "@/components/ui/Button";
import { CheckCircleIcon, PrinterIcon } from "@/components/ui/icons";
import Modal from "@/components/ui/Modal";
import { formatCurrency } from "@/lib/utils/format";
import { bookingPath, formatAppointment } from "../../constants";
import type { Booking } from "../../types";
import { useBookingReceipt } from "../../useBookingReceipt";

export default function BookingSavedModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const receipt = useBookingReceipt();
  return (
    <Modal
      open
      onClose={onClose}
      title="Booking saved"
      size="sm"
      footer={
        <>
          <Link
            href={bookingPath(booking.id)}
            className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            View booking
          </Link>
          <Button onClick={onClose}>New booking</Button>
        </>
      }
    >
      <div className="flex flex-col items-center py-2 text-center">
        <CheckCircleIcon className="size-12 text-emerald-600" />
        <p className="mt-3 font-medium text-stone-900">{booking.customer.name}</p>
        <p className="text-sm text-stone-500">{formatAppointment(booking.service_date_time)}</p>
        <div className="mt-4 grid w-full grid-cols-3 gap-2 rounded-lg bg-stone-50 p-3 text-sm">
          <div>
            <p className="text-xs text-stone-500">Total</p>
            <p className="font-semibold text-stone-900 tabular-nums">{formatCurrency(booking.final_total)}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Advance</p>
            <p className="font-semibold text-stone-900 tabular-nums">{formatCurrency(booking.advance_payment)}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Remaining</p>
            <p className="font-semibold text-amber-700 tabular-nums">{formatCurrency(booking.remaining_amount)}</p>
          </div>
        </div>
        <Button variant="secondary" className="mt-5" loading={receipt.busyId === booking.id} onClick={() => receipt.print(booking.id)}>
          {receipt.busyId !== booking.id && <PrinterIcon />}
          Print booking receipt
        </Button>
      </div>
    </Modal>
  );
}
