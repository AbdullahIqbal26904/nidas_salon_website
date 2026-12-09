"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { deactivateService, deleteServicePermanently } from "../servicesSlice";
import type { Service } from "../types";

interface DialogProps {
  service: Service;
  onClose: () => void;
}

/** DELETE on an active service = deactivate (soft). */
export function DeactivateServiceDialog({ service, onClose }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  return (
    <ConfirmDialog
      open
      title="Deactivate service?"
      confirmLabel="Deactivate"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={async () => {
        if (loading) return;
        setLoading(true);
        const result = await dispatch(deactivateService(service.id));
        setLoading(false);
        onClose();
        if (deactivateService.fulfilled.match(result)) dispatch(showToast(`“${service.name}” deactivated.`, "success"));
        else if (result.payload) dispatch(showToast(result.payload.message, "error"));
      }}
      message={
        <>
          <span className="font-medium text-stone-900">{service.name}</span> will no longer be available for new orders, bookings
          or deals. Deals that include it can&apos;t be edited until it&apos;s removed from them. Past sales are not affected.
        </>
      }
    />
  );
}

/** DELETE on a deactivated service = permanent. Strong confirm; 409 when it has history. */
export function DeleteServiceDialog({ service, onClose }: DialogProps) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <ConfirmDialog
      open
      title="Delete permanently?"
      confirmLabel="Delete forever"
      destructive
      loading={loading}
      confirmDisabled={!confirmed}
      onCancel={onClose}
      onConfirm={async () => {
        if (!confirmed || loading) return;
        setLoading(true);
        const result = await dispatch(deleteServicePermanently(service.id));
        setLoading(false);
        onClose();
        if (deleteServicePermanently.fulfilled.match(result)) {
          dispatch(showToast(result.payload.permanently_deleted ? `“${service.name}” deleted.` : `“${service.name}” deactivated.`, "success"));
        } else if (result.payload) {
          dispatch(
            showToast(
              /linked records exist/i.test(result.payload.message)
                ? "This service has sales history, so it can't be deleted. It stays deactivated."
                : result.payload.message,
              "error",
            ),
          );
        }
      }}
      message={
        <div className="space-y-3">
          <p>
            <span className="font-medium text-stone-900">{service.name}</span> will be erased for good. Services that were ever
            sold, booked or used in a deal can&apos;t be deleted and will stay deactivated.
          </p>
          <label className="flex items-center gap-2 text-sm text-stone-800">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="size-4 accent-red-600" />
            I understand this can&apos;t be undone
          </label>
        </div>
      }
    />
  );
}
