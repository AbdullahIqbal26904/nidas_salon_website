"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { hasInactiveService } from "../dealUtils";
import { deactivateDeal, reactivateDeal } from "../dealsSlice";
import type { Deal } from "../types";

/** Soft delete (the API has no hard delete). */
export function DeactivateDealDialog({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  return (
    <ConfirmDialog
      open
      title="Deactivate deal?"
      confirmLabel="Deactivate"
      destructive
      loading={loading}
      onCancel={onClose}
      onConfirm={async () => {
        setLoading(true);
        const result = await dispatch(deactivateDeal(deal.id));
        setLoading(false);
        onClose();
        dispatch(
          deactivateDeal.fulfilled.match(result)
            ? showToast(`“${deal.name}” deactivated.`, "success")
            : showToast(result.payload?.message ?? "Could not deactivate this deal.", "error"),
        );
      }}
      message={
        <>
          <span className="font-medium text-stone-900">{deal.name}</span> will no longer be offered in new orders or bookings.
          Past sales are not affected, and you can reactivate it at any time.
        </>
      }
    />
  );
}

/** PUT { is_active: true }. Blocked by the server while an inactive service is linked. */
export function useReactivateDeal() {
  const dispatch = useAppDispatch();
  return async (deal: Deal) => {
    if (hasInactiveService(deal)) {
      dispatch(showToast("Remove the inactive services from this deal before reactivating it.", "error"));
      return;
    }
    const result = await dispatch(reactivateDeal(deal.id));
    dispatch(
      reactivateDeal.fulfilled.match(result)
        ? showToast(`“${deal.name}” reactivated.`, "success")
        : showToast(result.payload?.message ?? "Could not reactivate this deal.", "error"),
    );
  };
}
