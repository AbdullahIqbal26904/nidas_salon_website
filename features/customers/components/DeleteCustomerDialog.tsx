"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { deleteCustomer } from "../customersSlice";
import type { Customer } from "../types";

interface DeleteCustomerDialogProps {
  customer: Customer;
  onClose: () => void;
  onDeleted?: () => void;
}

export default function DeleteCustomerDialog({ customer, onClose, onDeleted }: DeleteCustomerDialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    const result = await dispatch(deleteCustomer(customer.phone_number));
    setLoading(false);
    if (deleteCustomer.fulfilled.match(result)) {
      dispatch(showToast("Customer deleted.", "success"));
      onClose();
      onDeleted?.();
    } else {
      // e.g. "Cannot delete customer with existing linked records"
      dispatch(showToast(result.payload?.message ?? "Could not delete this customer.", "error"));
      onClose();
    }
  }

  return (
    <ConfirmDialog
      open
      title="Delete customer?"
      destructive
      confirmLabel="Delete"
      loading={loading}
      onCancel={onClose}
      onConfirm={handleConfirm}
      message={
        <>
          <span className="font-medium text-stone-900">{customer.name}</span> ({customer.phone_number}) will be
          permanently deleted. Customers with orders or bookings can&apos;t be deleted.
        </>
      }
    />
  );
}
