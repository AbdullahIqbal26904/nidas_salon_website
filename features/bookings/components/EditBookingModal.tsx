"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { fromLocalInputValue, toLocalInputValue } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/format";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { bookingFieldErrors } from "../bookingErrors";
import { updateBooking } from "../bookingsSlice";
import { BOOKING_STATUSES } from "../constants";
import type { Booking, BookingStatus, UpdateBookingBody } from "../types";

function statusNote(booking: Booking, to: BookingStatus): string | null {
  if (to === booking.status) return null;
  if (to === "completed")
    return `The remaining ${formatCurrency(booking.remaining_amount)} will be recorded as collected (fully paid).`;
  if (to === "cancelled") return "The advance will be treated as refunded and removed from income.";
  return "Reopening recalculates the remaining balance (total − advance).";
}

/**
 * Edit status, appointment time, advance and notes. Line items are not edited
 * here: changing them re-prices the booking at today's catalog prices.
 */
export default function EditBookingModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<BookingStatus>(booking.status);
  const [serviceAt, setServiceAt] = useState(toLocalInputValue(booking.service_date_time));
  const [advance, setAdvance] = useState(String(booking.advance_payment));
  const [notes, setNotes] = useState(booking.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [clientErrors, setClientErrors] = useState<{ service?: string; advance?: string }>({});

  const service = fromLocalInputValue(serviceAt);
  const advanceValue = advance.trim() === "" ? 0 : Math.round(Number(advance) * 100) / 100;

  const changes: UpdateBookingBody = {};
  if (status !== booking.status) changes.status = status;
  if (service && service.getTime() !== new Date(booking.service_date_time).setSeconds(0, 0)) {
    changes.service_date_time = service.toISOString();
  }
  if (Number.isFinite(advanceValue) && advanceValue !== booking.advance_payment) changes.advance_payment = advanceValue;
  if (notes.trim() !== (booking.notes ?? "")) changes.notes = notes.trim();
  const hasChanges = Object.keys(changes).length > 0;

  const serverFields = bookingFieldErrors(apiError);
  const errors = {
    service: clientErrors.service ?? serverFields.service,
    advance: clientErrors.advance ?? serverFields.advance,
    notes: serverFields.notes,
  };
  const banner = apiError && !errors.service && !errors.advance && !errors.notes ? apiError.message : null;
  const note = statusNote(booking, status);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof clientErrors = {};
    if (!service) next.service = "Please pick a valid date and time.";
    else if (service.getTime() < new Date(booking.booking_date_time).getTime())
      next.service = "The appointment must be on or after the booking time.";
    if (!Number.isFinite(advanceValue) || advanceValue < 0) next.advance = "Enter an amount of 0 or more.";
    else if (advanceValue > booking.final_total) next.advance = `Can't be more than the total (${formatCurrency(booking.final_total)}).`;
    setClientErrors(next);
    if (Object.keys(next).length || !hasChanges) return;

    setSaving(true);
    setApiError(null);
    const result = await dispatch(updateBooking({ id: booking.id, changes }));
    setSaving(false);
    if (updateBooking.fulfilled.match(result)) {
      dispatch(showToast("Booking updated.", "success"));
      onClose();
    } else {
      setApiError(result.payload ?? { message: "Could not update this booking." });
    }
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title="Edit booking"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-booking-form" loading={saving} disabled={!hasChanges}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-booking-form" onSubmit={save} className="flex flex-col gap-4" noValidate>
        {banner && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {banner}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Status"
            options={BOOKING_STATUSES}
            value={status}
            onChange={(e) => setStatus(e.target.value as BookingStatus)}
          />
          <Input
            label="Appointment"
            type="datetime-local"
            value={serviceAt}
            min={toLocalInputValue(booking.booking_date_time)}
            onChange={(e) => {
              setServiceAt(e.target.value);
              setClientErrors((c) => ({ ...c, service: undefined }));
            }}
            error={errors.service}
          />
        </div>
        {note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{note}</p>}
        <Input
          label="Advance received (total)"
          type="number"
          inputMode="decimal"
          min={0}
          step={0.01}
          max={booking.final_total}
          value={advance}
          onChange={(e) => {
            setAdvance(e.target.value);
            setClientErrors((c) => ({ ...c, advance: undefined }));
          }}
          error={errors.advance}
          hint={`The total advance so far, not an extra amount. Booking total ${formatCurrency(booking.final_total)}.`}
        />
        <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={3} error={errors.notes} />
      </form>
    </Modal>
  );
}
