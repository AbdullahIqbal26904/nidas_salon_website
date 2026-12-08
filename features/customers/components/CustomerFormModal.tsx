"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Textarea from "@/components/ui/Textarea";
import { fieldError } from "@/lib/api/errors";
import { isValidPhone, normalizePhone, phoneError } from "@/lib/utils/phone";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  createCustomer,
  customerLookupReset,
  lookupCustomer,
  selectCustomerLookup,
  updateCustomer,
} from "../customersSlice";
import type { Customer, UpdateCustomerBody } from "../types";
import { customerPath } from "./paths";

interface CustomerFormModalProps {
  /** Present = edit mode. */
  customer?: Customer;
  onClose: () => void;
  /** Called with the saved customer and, for edits, the phone it had before. */
  onSaved?: (customer: Customer, previousPhone?: string) => void;
  /** Create mode: pre-filled phone (e.g. from the POS lookup). */
  initialPhone?: string;
  /** Create mode: when the phone already exists, offer "Use this customer" instead of a profile link. */
  onExistingFound?: (customer: Customer) => void;
}

interface Values {
  name: string;
  phone: string;
  notes: string;
}

function validate({ name, phone, notes }: Values): Partial<Record<keyof Values, string>> {
  const errors: Partial<Record<keyof Values, string>> = {};
  const n = name.trim();
  if (n.length < 2) errors.name = "Name must have at least 2 characters.";
  else if (n.length > 100) errors.name = "Name can have at most 100 characters.";
  const p = phoneError(phone);
  if (p) errors.phone = p;
  if (notes.trim().length > 2000) errors.notes = "Notes can have at most 2000 characters.";
  return errors;
}

export default function CustomerFormModal({ customer, onClose, onSaved, initialPhone, onExistingFound }: CustomerFormModalProps) {
  const isEdit = !!customer;
  const dispatch = useAppDispatch();
  const lookup = useAppSelector(selectCustomerLookup);

  const [values, setValues] = useState<Values>({
    name: customer?.name ?? "",
    phone: customer?.phone_number ?? initialPhone ?? "",
    notes: customer?.notes ?? "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<ApiError | null>(null);

  useEffect(() => {
    dispatch(customerLookupReset());
    return () => {
      dispatch(customerLookupReset());
    };
  }, [dispatch]);

  const normalizedPhone = normalizePhone(values.phone);
  // A stored phone that was never normalized must not be "changed" just by opening the form.
  const phoneChanged = isEdit && values.phone.trim() !== customer.phone_number;
  const existing = !isEdit && lookup.status === "found" && lookup.phone === normalizedPhone ? lookup.customer : null;

  const changes: UpdateCustomerBody = {};
  if (isEdit) {
    if (values.name.trim() !== customer.name) changes.name = values.name.trim();
    if (phoneChanged) changes.phone_number = normalizedPhone;
    if (values.notes.trim() !== (customer.notes ?? "")) changes.notes = values.notes.trim();
  }
  const hasChanges = Object.keys(changes).length > 0;

  const clientErrors = submitted ? validate(values) : {};
  const phoneTaken = serverError && /phone already exists/i.test(serverError.message) ? serverError.message : undefined;
  const errors = {
    name: clientErrors.name ?? fieldError(serverError, "name"),
    phone: clientErrors.phone ?? fieldError(serverError, "phone_number") ?? phoneTaken,
    notes: clientErrors.notes ?? fieldError(serverError, "notes"),
  };
  const bannerError = serverError && !errors.name && !errors.phone && !errors.notes ? serverError.message : null;

  const set = (field: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setServerError(null);
    if (field === "phone" && lookup.phone && lookup.phone !== normalizePhone(e.target.value)) {
      dispatch(customerLookupReset());
    }
  };

  function handlePhoneBlur() {
    if (isEdit && !phoneChanged) return;
    if (normalizedPhone !== values.phone) setValues((v) => ({ ...v, phone: normalizedPhone }));
    if (!isEdit && isValidPhone(normalizedPhone) && lookup.phone !== normalizedPhone) {
      dispatch(lookupCustomer(normalizedPhone));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (Object.keys(validate(values)).length) return;

    setSaving(true);
    try {
      if (isEdit) {
        const result = await dispatch(updateCustomer({ phone: customer.phone_number, changes }));
        if (updateCustomer.rejected.match(result)) return setServerError(result.payload ?? { message: "Update failed." });
        dispatch(showToast("Customer updated.", "success"));
        onSaved?.(result.payload, customer.phone_number);
      } else {
        // Create is find-or-create on the backend, so confirm the phone is free first.
        if (lookup.phone !== normalizedPhone || lookup.status !== "notFound") {
          const check = await dispatch(lookupCustomer(normalizedPhone));
          if (lookupCustomer.fulfilled.match(check) && check.payload) return;
        }
        const result = await dispatch(
          createCustomer({
            name: values.name.trim(),
            phone_number: normalizedPhone,
            ...(values.notes.trim() && { notes: values.notes.trim() }),
          }),
        );
        if (createCustomer.rejected.match(result)) return setServerError(result.payload ?? { message: "Could not create customer." });
        dispatch(showToast("Customer created.", "success"));
        onSaved?.(result.payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit customer" : "Add customer"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={saving} disabled={!!existing || (isEdit && !hasChanges)}>
            {isEdit ? "Save changes" : "Add customer"}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {bannerError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {bannerError}
          </p>
        )}

        <Input
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          autoFocus={!isEdit && !initialPhone}
          placeholder="03001234567"
          value={values.phone}
          onChange={set("phone")}
          onBlur={handlePhoneBlur}
          error={errors.phone}
          hint={!isEdit && lookup.status === "loading" && lookup.phone === normalizedPhone ? "Checking…" : "Digits only, 8–20."}
        />

        {existing && (
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Customer already exists: <span className="font-medium">{existing.name}</span>.{" "}
            {onExistingFound ? (
              <button
                type="button"
                onClick={() => {
                  onExistingFound(existing);
                  onClose();
                }}
                className="font-medium underline underline-offset-2"
              >
                Use this customer
              </button>
            ) : (
              <Link href={customerPath(existing.phone_number)} onClick={onClose} className="font-medium underline underline-offset-2">
                View profile
              </Link>
            )}
          </div>
        )}

        {phoneChanged && (
          <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Changing the phone number moves all of this customer&apos;s orders and bookings to the new number.
          </p>
        )}

        <Input
          label="Name"
          autoComplete="off"
          autoFocus={isEdit || !!initialPhone}
          value={values.name}
          onChange={set("name")}
          maxLength={100}
          error={errors.name}
        />

        <Textarea
          label="Notes"
          placeholder="Preferences, allergies, favourite stylist…"
          value={values.notes}
          onChange={set("notes")}
          maxLength={2000}
          error={errors.notes}
          hint="Optional."
        />
      </form>
    </Modal>
  );
}
