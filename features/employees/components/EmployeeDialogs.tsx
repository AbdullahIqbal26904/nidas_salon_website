"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { deleteEmployee, selectEmployees, setEmployeeActive } from "../employeesSlice";
import type { Employee } from "../types";

/** Toggle active (preferred to delete). Returns a handler with toasts. */
export function useSetActive() {
  const dispatch = useAppDispatch();
  return async (employee: Employee, isActive: boolean) => {
    const result = await dispatch(setEmployeeActive({ id: employee.id, isActive }));
    if (setEmployeeActive.fulfilled.match(result)) {
      dispatch(showToast(`${employee.name} ${isActive ? "reactivated" : "deactivated"}.`, "success"));
      return true;
    }
    if (result.payload) dispatch(showToast(result.payload.message, "error"));
    return false;
  };
}

/** Permanent delete (employee + all attendance), with "Deactivate instead" as the safer default. */
export function DeleteEmployeeDialog({ employee, onClose, onDeleted }: { employee: Employee; onClose: () => void; onDeleted?: () => void }) {
  const dispatch = useAppDispatch();
  const busy = useAppSelector(selectEmployees).busyIds.includes(employee.id);
  const setActive = useSetActive();
  const [confirmed, setConfirmed] = useState(false);

  async function remove() {
    const result = await dispatch(deleteEmployee(employee.id));
    if (deleteEmployee.fulfilled.match(result)) {
      dispatch(showToast(`${employee.name} deleted.`, "success"));
      onClose();
      onDeleted?.();
    } else if (result.payload) dispatch(showToast(result.payload.message, "error"));
  }

  return (
    <Modal
      open
      size="sm"
      onClose={busy ? () => {} : onClose}
      title="Delete employee permanently?"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {employee.isActive && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                if (await setActive(employee, false)) onClose();
              }}
            >
              Deactivate instead
            </Button>
          )}
          <Button variant="danger" disabled={!confirmed} loading={busy} onClick={remove}>
            Delete
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-stone-600">
        <p>
          This permanently deletes <span className="font-medium text-stone-900">{employee.name}</span> and{" "}
          <span className="font-medium text-stone-900">all of their attendance records</span>. It can&apos;t be undone.
        </p>
        {employee.isActive && <p>If they have left, deactivating keeps their history.</p>}
        <label className="flex items-center gap-2 text-stone-800">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="size-4 accent-red-600" />
          Delete the employee and their attendance
        </label>
      </div>
    </Modal>
  );
}
