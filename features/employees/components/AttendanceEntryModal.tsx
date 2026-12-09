"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { fieldError } from "@/lib/api/errors";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  formatDay,
  isDuplicateAttendance,
  isoDatePart,
  localDayTimeToIso,
  recordForDay,
  toTimeInput,
  todayLocal,
} from "../employeeUtils";
import { addAttendance, selectAttendance, selectEmployees, updateAttendance } from "../employeesSlice";
import type { Attendance, Employee, UpdateAttendanceBody } from "../types";

interface AttendanceEntryModalProps {
  employee: Employee;
  /** Present = edit that record. */
  record?: Attendance;
  onClose: () => void;
  /** Switch to editing another record (e.g. the existing one for a duplicate day). */
  onEditRecord: (record: Attendance) => void;
}

/**
 * Manual attendance entry / correction. Times are local pickers converted with
 * toISOString() (the API only accepts UTC "Z"); the date is the local work day.
 */
export default function AttendanceEntryModal({ employee, record, onClose, onEditRecord }: AttendanceEntryModalProps) {
  const isEdit = !!record;
  const dispatch = useAppDispatch();
  const attendance = useAppSelector(selectAttendance(employee.id));
  const busy = useAppSelector(selectEmployees).busyIds.includes(employee.id);

  const [day, setDay] = useState(record ? isoDatePart(record.date) : todayLocal());
  const [timeIn, setTimeIn] = useState(record ? toTimeInput(record.timeIn) : "09:00");
  const [timeOut, setTimeOut] = useState(record?.timeOut ? toTimeInput(record.timeOut) : "");
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const timeOutLocked = isEdit && !!record.timeOut;
  const inIso = localDayTimeToIso(day, timeIn);
  const outIso = timeOut ? localDayTimeToIso(day, timeOut) : null;
  const existing = !isEdit ? recordForDay(attendance?.data, day) : undefined;

  const errors = {
    day: !day ? "Pick a date." : day > todayLocal() ? "Attendance can't be in the future." : undefined,
    timeIn: !inIso ? "Pick the clock-in time." : undefined,
    timeOut:
      timeOutLocked && !timeOut
        ? "The clock-out time can't be removed once set."
        : outIso && inIso && outIso <= inIso
          ? "Clock-out must be after clock-in."
          : undefined,
  };
  const server = {
    day: fieldError(apiError, "date"),
    timeIn: fieldError(apiError, "timeIn"),
    timeOut: fieldError(apiError, "timeOut"),
  };
  const duplicate = isDuplicateAttendance(apiError) || !!existing;

  const changes: UpdateAttendanceBody = {};
  // Compare at the pickers' minute precision so untouched fields are not re-sent.
  if (isEdit && inIso && timeIn !== toTimeInput(record.timeIn)) changes.timeIn = inIso;
  if (isEdit && outIso && timeOut !== (record.timeOut ? toTimeInput(record.timeOut) : "")) changes.timeOut = outIso;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    if (Object.values(errors).some(Boolean) || !inIso || (!isEdit && existing)) return;
    if (isEdit && Object.keys(changes).length === 0) return onClose();

    const result = isEdit
      ? await dispatch(updateAttendance({ employeeId: employee.id, attendanceId: record.id, changes }))
      : await dispatch(addAttendance({ employeeId: employee.id, body: { date: day, timeIn: inIso, ...(outIso && { timeOut: outIso }) } }));
    if (result.meta.requestStatus === "fulfilled") {
      dispatch(showToast(isEdit ? "Attendance updated." : "Attendance added.", "success"));
      onClose();
    } else {
      setApiError((result.payload as ApiError | undefined) ?? { message: "Could not save attendance." });
    }
  }

  const show = (k: keyof typeof errors) => (submitted || k === "timeOut" ? errors[k] : undefined) ?? server[k];
  const banner = apiError && !isDuplicateAttendance(apiError) && !server.day && !server.timeIn && !server.timeOut ? apiError.message : null;
  const duplicateRecord = existing ?? (isDuplicateAttendance(apiError) ? recordForDay(attendance?.data, day) : undefined);

  return (
    <Modal
      open
      size="sm"
      onClose={busy ? () => {} : onClose}
      title={isEdit ? `Edit attendance · ${formatDay(day)}` : `Add attendance · ${employee.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="attendance-form" loading={busy} disabled={!isEdit && duplicate}>
            {isEdit ? "Save" : "Add entry"}
          </Button>
        </>
      }
    >
      <form id="attendance-form" onSubmit={save} className="space-y-4" noValidate>
        {banner && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{banner}</p>}
        {!isEdit && (
          <Input
            label="Work day"
            type="date"
            max={todayLocal()}
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setApiError(null);
            }}
            error={show("day")}
          />
        )}
        {!isEdit && duplicate && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span>There&apos;s already an entry for this day.</span>
            {duplicateRecord && (
              <button type="button" onClick={() => onEditRecord(duplicateRecord)} className="font-medium underline underline-offset-2">
                Edit it
              </button>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Clock in" type="time" value={timeIn} onChange={(e) => setTimeIn(e.target.value)} error={show("timeIn")} />
          <Input
            label="Clock out"
            type="time"
            value={timeOut}
            onChange={(e) => setTimeOut(e.target.value)}
            error={show("timeOut")}
            hint={timeOutLocked ? "Can be changed, not removed." : "Leave empty if still working."}
          />
        </div>
      </form>
    </Modal>
  );
}
