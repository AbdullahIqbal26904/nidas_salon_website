"use client";

import { useEffect, useRef, useState } from "react";
import ItemPicker from "@/features/catalog/components/ItemPicker";
import CustomerPicker from "@/features/customers/components/CustomerPicker";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import {
  bookingCustomerAttached,
  bookingCustomerDetached,
  bookingItemAdded,
  findCustomerForBooking,
  previewBooking,
  saveBooking,
  selectBookingDraft,
  selectBookingPreviewFresh,
  validateBookingDraft,
} from "../../bookingDraftSlice";
import { mapBookingErrors } from "../../bookingErrors";
import type { Booking } from "../../types";
import AppointmentCard from "./AppointmentCard";
import BookingCartPanel from "./BookingCartPanel";
import BookingSavedModal from "./BookingSavedModal";

export default function NewBookingPage({ initialPhone }: { initialPhone?: string }) {
  const dispatch = useAppDispatch();
  const draft = useAppSelector(selectBookingDraft);
  const fresh = useAppSelector(selectBookingPreviewFresh);
  const [attempted, setAttempted] = useState(false);
  const [saved, setSaved] = useState<Booking | null>(null);

  // Server pricing 300ms after the items or advance stop changing.
  const debouncedVersion = useDebouncedValue(draft.version, 300);
  useEffect(() => {
    dispatch(previewBooking());
  }, [debouncedVersion, dispatch]);

  // "New booking" from a customer profile pre-attaches that customer.
  const attachedFromLink = useRef(false);
  useEffect(() => {
    if (!initialPhone || attachedFromLink.current) return;
    attachedFromLink.current = true;
    if (draft.customer?.phone_number !== initialPhone) dispatch(findCustomerForBooking(initialPhone));
  }, [initialPhone, draft.customer, dispatch]);

  // Client checks: the appointment error only after a save attempt or once a time is picked.
  const client = validateBookingDraft(draft);
  const previewError = draft.preview.forVersion === draft.version ? draft.preview.error : null;
  const server = mapBookingErrors(draft.submit.error ?? previewError, draft.lines);
  const errors = {
    service: (attempted || draft.serviceAt ? client.service : undefined) ?? server.fields.service,
    booked: client.booked ?? server.fields.booked,
    advance: client.advance ?? (fresh && !draft.preview.advanceAccepted ? "The advance can't be more than the booking total." : undefined) ?? server.fields.advance,
  };

  const blocker = !draft.customer
    ? "Attach a customer to continue."
    : draft.lines.length === 0
      ? "Add at least one item."
      : !draft.serviceAt
        ? "Pick the appointment date and time."
        : previewError
          ? "Fix the highlighted items to continue."
          : null;
  const canSave =
    !!draft.customer &&
    draft.lines.length > 0 &&
    fresh &&
    !previewError &&
    draft.preview.advanceAccepted &&
    !errors.booked &&
    !errors.advance &&
    draft.submit.status !== "loading";

  async function save() {
    setAttempted(true);
    if (Object.keys(validateBookingDraft(draft)).length) return;
    const result = await dispatch(saveBooking());
    if (saveBooking.fulfilled.match(result)) {
      setAttempted(false);
      setSaved(result.payload);
      dispatch(showToast(`Booking saved for ${result.payload.customer.name}.`, "success"));
    }
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">New booking</h1>
        <p className="mt-1 text-sm text-stone-500">Book an appointment and record the advance payment.</p>
      </div>

      <div className="grid gap-6 lg:h-[calc(100dvh-12rem)] lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-h-0 flex-col gap-4">
          <AppointmentCard errors={errors} />
          <div className="flex min-h-0 flex-1 flex-col">
            <ItemPicker lines={draft.lines} onAdd={(item) => dispatch(bookingItemAdded(item))} />
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-4">
          <CustomerPicker
            customer={draft.customer}
            lookup={draft.customerLookup}
            onFind={(phone) => dispatch(findCustomerForBooking(phone))}
            onAttach={(c) => dispatch(bookingCustomerAttached(c))}
            onDetach={() => dispatch(bookingCustomerDetached())}
          />
          <BookingCartPanel
            lineErrors={server.lines}
            advanceError={errors.advance}
            general={server.general}
            canSave={canSave}
            blocker={blocker}
            onSave={save}
          />
        </div>
      </div>

      {saved && <BookingSavedModal booking={saved} onClose={() => setSaved(null)} />}
    </>
  );
}
