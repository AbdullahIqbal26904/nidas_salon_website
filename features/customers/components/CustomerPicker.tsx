"use client";

import { useId, useState } from "react";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PlusIcon, XIcon } from "@/components/ui/icons";
import { normalizePhone, phoneError } from "@/lib/utils/phone";
import type { ApiError } from "@/types/api";
import type { Customer } from "../types";
import CustomerFormModal from "./CustomerFormModal";

export interface CustomerLookupState {
  phone: string | null;
  status: "idle" | "loading" | "notFound" | "error";
  error: ApiError | null;
}

interface CustomerPickerProps {
  customer: Customer | null;
  lookup: CustomerLookupState;
  onFind: (phone: string) => void;
  onAttach: (customer: Customer) => void;
  onDetach: () => void;
}

/**
 * Find a customer by phone (normalized), or create them inline. Used by the
 * POS and the new-booking screen; both need the customer to exist first.
 */
export default function CustomerPicker({ customer, lookup: customerLookup, onFind, onAttach, onDetach }: CustomerPickerProps) {
  const [phone, setPhone] = useState("");
  const [inputError, setInputError] = useState<string | undefined>();
  const [creating, setCreating] = useState(false);
  const inputId = useId();

  function find(e: React.FormEvent) {
    e.preventDefault();
    const error = phoneError(phone);
    setInputError(error);
    if (error) return;
    const digits = normalizePhone(phone);
    setPhone(digits);
    onFind(digits);
  }

  if (customer) {
    return (
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-white">
              {customer.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate font-medium text-stone-900">{customer.name}</p>
              <p className="text-sm text-stone-500 tabular-nums">{customer.phone_number}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onDetach} aria-label="Change customer">
            <XIcon />
            Change
          </Button>
        </div>
        {customer.notes && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs whitespace-pre-wrap text-amber-900">{customer.notes}</p>
        )}
      </Card>
    );
  }

  const loading = customerLookup.status === "loading";
  const lookedUp = customerLookup.phone === normalizePhone(phone);

  return (
    <Card className="p-4">
      <form onSubmit={find} className="flex flex-col gap-2" noValidate>
        <label htmlFor={inputId} className="text-sm font-medium text-stone-700">
          Customer phone
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="03001234567"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setInputError(undefined);
            }}
            aria-invalid={!!inputError}
            className="h-10 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-sm tabular-nums placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
          />
          <Button type="submit" variant="secondary" loading={loading}>
            Find
          </Button>
        </div>
        {inputError && <p className="text-xs text-red-600">{inputError}</p>}
        {lookedUp && customerLookup.status === "notFound" && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-stone-100 px-3 py-2">
            <p className="text-sm text-stone-700">No customer with this number.</p>
            <Button size="sm" type="button" onClick={() => setCreating(true)}>
              <PlusIcon />
              Create
            </Button>
          </div>
        )}
        {lookedUp && customerLookup.status === "error" && (
          <p className="text-xs text-red-600">{customerLookup.error?.message}</p>
        )}
      </form>

      {creating && (
        <CustomerFormModal
          initialPhone={normalizePhone(phone)}
          onClose={() => setCreating(false)}
          onSaved={onAttach}
          onExistingFound={onAttach}
        />
      )}
    </Card>
  );
}
