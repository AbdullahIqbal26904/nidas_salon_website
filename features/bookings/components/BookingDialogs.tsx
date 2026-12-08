"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { useNow } from "@/lib/hooks/useNow";
import { fromLocalInputValue, toLocalInputValue } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/format";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { bookingFieldErrors } from "../bookingErrors";
import { deleteBooking, updateBooking } from "../bookingsSlice";
import { formatAppointment } from "../constants";
import type { Booking, UpdateBookingBody } from "../types";

interface DialogProps {
  booking: Booking;
  onClose: () => void;
  onDone?: () => void;
}

/** Runs an update, toasts the result, closes. */
function useBookingUpdate({ booking, onClose, onDone }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  async function run(changes: UpdateBookingBody, success: string) {
    setLoading(true);
    const result = await dispatch(updateBooking({ id: booking.id, changes }));
    setLoading(false);
    if (updateBooking.fulfilled.match(result)) {
      dispatch(showToast(success, "success"));
      onClose();
      onDone?.();
      return null;
    }
    return result.payload ?? { message: "Could not update this booking." };
  }
  return { run, loading, dispatch };
}

/** Customer came and paid the rest: status → completed, remaining → 0. */
export function CompleteBookingDialog(props: DialogProps) {
  const { booking, onClose } = props;
  const { run, loading, dispatch } = useBookingUpdate(props);
  const due = booking.remaining_amount;

  return (
    <ConfirmDialog
      open
      title="Complete booking?"
      confirmLabel={due > 0 ? `Collect ${formatCurrency(due)} & complete` : "Mark as completed"}
      loading={loading}
      onCancel={onClose}
      onConfirm={async () => {
        const error = await run({ status: "completed" }, `Booking for ${booking.customer.name} completed.`);
        if (error) {
          dispatch(showToast(error.message, "error"));
          onClose();
        }
      }}
      message={
        due > 0 ? (
          <>
            Collect the remaining <span className="font-semibold text-stone-900">{formatCurrency(due)}</span> from{" "}
            {booking.customer.name}. The booking will be marked as fully paid.
          </>
        ) : (
          <>The booking is already fully paid. It will be marked as completed.</>
        )
      }
    />
  );
}

/** Cancel: the advance is treated as refunded and leaves income. */
export function CancelBookingDialog(props: DialogProps) {
  const { booking, onClose } = props;
  const { run, loading, dispatch } = useBookingUpdate(props);

  return (
    <ConfirmDialog
      open
      title="Cancel booking?"
      confirmLabel="Cancel booking"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={async () => {
        const error = await run({ status: "cancelled" }, "Booking cancelled.");
        if (error) {
          dispatch(showToast(error.message, "error"));
          onClose();
        }
      }}
      message={
        <>
          {booking.customer.name}&apos;s appointment on {formatAppointment(booking.service_date_time)} will be cancelled.
          {booking.advance_payment > 0 && (
            <>
              {" "}
              The advance of <span className="font-semibold text-stone-900">{formatCurrency(booking.advance_payment)}</span> will
              be treated as <span className="font-semibold text-stone-900">refunded</span> and removed from income.
            </>
          )}
        </>
      }
    />
  );
}

export function DeleteBookingDialog({ booking, onClose, onDone }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);

  return (
    <ConfirmDialog
      open
      title="Delete booking permanently?"
      confirmLabel="Delete"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={async () => {
        setLoading(true);
        const result = await dispatch(deleteBooking(booking.id));
        setLoading(false);
        onClose();
        if (deleteBooking.fulfilled.match(result)) {
          dispatch(showToast("Booking deleted.", "success"));
          onDone?.();
        } else {
          dispatch(showToast(result.payload?.message ?? "Could not delete this booking.", "error"));
        }
      }}
      message={
        <>
          {booking.customer.name}&apos;s booking on {formatAppointment(booking.service_date_time)} will be erased and can&apos;t be
          recovered. To keep a record, cancel it instead.
        </>
      }
    />
  );
}

/** Move the appointment; must stay on or after the booking time. */
export function RescheduleDialog(props: DialogProps) {
  const { booking, onClose } = props;
  const { run, loading } = useBookingUpdate(props);
  const [value, setValue] = useState(toLocalInputValue(booking.service_date_time));
  const [error, setError] = useState<string | undefined>();

  const now = useNow();
  const picked = fromLocalInputValue(value);
  const inPast = !!picked && picked.getTime() < now;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!picked) return setError("Please pick a valid date and time.");
    if (picked.getTime() < new Date(booking.booking_date_time).getTime()) {
      return setError(`Must be on or after the booking time (${formatAppointment(booking.booking_date_time)}).`);
    }
    const apiError = await run({ service_date_time: picked.toISOString() }, `Rescheduled to ${formatAppointment(picked.toISOString())}.`);
    if (apiError) setError(bookingFieldErrors(apiError).service ?? apiError.message);
  }

  return (
    <Modal
      open
      onClose={loading ? () => {} : onClose}
      title="Reschedule appointment"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form="reschedule-form" loading={loading}>
            Save
          </Button>
        </>
      }
    >
      <form id="reschedule-form" onSubmit={save} className="space-y-3">
        <p className="text-sm text-stone-600">
          {booking.customer.name} · currently {formatAppointment(booking.service_date_time)}
        </p>
        <Input
          label="New date and time"
          type="datetime-local"
          value={value}
          min={toLocalInputValue(booking.booking_date_time)}
          onChange={(e) => {
            setValue(e.target.value);
            setError(undefined);
          }}
          error={error}
          hint={inPast ? "This time is in the past." : undefined}
        />
      </form>
    </Modal>
  );
}
