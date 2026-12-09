"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import Textarea from "@/components/ui/Textarea";
import { normalizePhone } from "@/lib/utils/phone";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  ROLES,
  buildCreateEmployee,
  buildEmployeeChanges,
  formatCnic,
  isoDatePart,
  mapEmployeeErrors,
  todayLocal,
  validateEmployee,
  type EmployeeFormValues,
} from "../employeeUtils";
import { createEmployee, updateEmployee } from "../employeesSlice";
import type { Employee } from "../types";

interface EmployeeFormModalProps {
  employee?: Employee;
  onClose: () => void;
  onSaved?: (employee: Employee) => void;
}

export default function EmployeeFormModal({ employee, onClose, onSaved }: EmployeeFormModalProps) {
  const isEdit = !!employee;
  const dispatch = useAppDispatch();
  const [values, setValues] = useState<EmployeeFormValues>({
    name: employee?.name ?? "",
    phone: employee?.phone ?? "",
    cnic: employee ? formatCnic(employee.cnic) : "",
    dateOfBirth: isoDatePart(employee?.dateOfBirth),
    hireDate: employee ? isoDatePart(employee.hireDate) : todayLocal(),
    role: employee?.role ?? "",
    salary: employee ? String(Number(employee.salary)) : "",
    address: employee?.address ?? "",
    isActive: employee?.isActive ?? true,
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  const client = validateEmployee(values);
  const server = mapEmployeeErrors(apiError);
  const err = (k: keyof typeof client) => (submitted ? client[k] : undefined) ?? server[k];
  const changes = isEdit ? buildEmployeeChanges(employee, values) : null;
  // An empty PUT "succeeds" without changing anything: don't send one.
  const hasChanges = !isEdit || Object.keys(changes!).length > 0;

  const set = <K extends keyof EmployeeFormValues>(key: K, value: EmployeeFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setApiError(null);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    if (Object.keys(client).length || !hasChanges) return;
    setSaving(true);
    const result = isEdit
      ? await dispatch(updateEmployee({ id: employee.id, changes: changes! }))
      : await dispatch(createEmployee(buildCreateEmployee(values)));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      const saved = result.payload as Employee;
      dispatch(showToast(isEdit ? "Employee updated." : `${saved.name} added.`, "success"));
      onSaved?.(saved);
      onClose();
    } else {
      setApiError((result.payload as ApiError | undefined) ?? { message: "Could not save the employee." });
    }
  }

  return (
    <Modal
      open
      size="lg"
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit employee" : "Add employee"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="employee-form" loading={saving} disabled={!hasChanges}>
            {isEdit ? "Save changes" : "Add employee"}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {server.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            {server.general}
          </p>
        )}
        <div className="sm:col-span-2">
          <Input label="Full name" value={values.name} maxLength={100} autoFocus={!isEdit} onChange={(e) => set("name", e.target.value)} error={err("name")} />
        </div>
        <Input
          label="Phone"
          type="tel"
          inputMode="tel"
          placeholder="03001234567"
          value={values.phone}
          onChange={(e) => set("phone", e.target.value)}
          onBlur={() => set("phone", normalizePhone(values.phone))}
          error={err("phone")}
        />
        <Input
          label="CNIC"
          inputMode="numeric"
          placeholder="12345-6789012-3"
          value={values.cnic}
          maxLength={15}
          onChange={(e) => set("cnic", formatCnic(e.target.value))}
          error={err("cnic")}
          className="font-mono tracking-wide"
        />
        <Select
          label="Role"
          placeholder="Select a role"
          options={ROLES}
          value={values.role}
          onChange={(e) => set("role", e.target.value as EmployeeFormValues["role"])}
          error={err("role")}
        />
        <Input
          label="Monthly salary (PKR)"
          type="number"
          inputMode="decimal"
          min={1}
          step={1}
          value={values.salary}
          onChange={(e) => set("salary", e.target.value)}
          error={err("salary")}
        />
        <Input
          label="Date of birth"
          type="date"
          max={todayLocal()}
          value={values.dateOfBirth}
          onChange={(e) => set("dateOfBirth", e.target.value)}
          error={err("dateOfBirth")}
        />
        <Input
          label="Hire date"
          type="date"
          value={values.hireDate}
          onChange={(e) => set("hireDate", e.target.value)}
          error={err("hireDate")}
          hint={isEdit ? "Can be changed, not removed." : undefined}
        />
        <div className="sm:col-span-2">
          <Textarea label="Address" rows={2} value={values.address} onChange={(e) => set("address", e.target.value)} error={err("address")} hint="Optional." />
        </div>
        <div className="sm:col-span-2">
          <Switch
            checked={values.isActive}
            onChange={(v) => set("isActive", v)}
            label="Currently employed"
            description="Turn off for people who have left. Their attendance history is kept."
          />
        </div>
      </form>
    </Modal>
  );
}
