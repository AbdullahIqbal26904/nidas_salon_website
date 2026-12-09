"use client";

import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { formatTime, isDuplicateAttendance, todayLocal } from "./employeeUtils";
import { addAttendance, fetchAttendance, updateAttendance } from "./employeesSlice";
import type { Attendance, Employee } from "./types";

/** Clock in (POST today's local date + now) and clock out (PUT timeOut = now), with UTC "Z" times. */
export function useClock() {
  const dispatch = useAppDispatch();

  async function clockIn(employee: Employee) {
    const result = await dispatch(
      addAttendance({ employeeId: employee.id, body: { date: todayLocal(), timeIn: new Date().toISOString() } }),
    );
    if (addAttendance.fulfilled.match(result)) {
      dispatch(showToast(`${employee.name} clocked in at ${formatTime(result.payload.timeIn)}.`, "success"));
    } else if (result.payload) {
      if (isDuplicateAttendance(result.payload)) {
        dispatch(showToast(`${employee.name} is already clocked in today.`, "info"));
        dispatch(fetchAttendance(employee.id));
      } else dispatch(showToast(result.payload.message, "error"));
    }
  }

  async function clockOut(employee: Employee, record: Attendance) {
    const now = new Date();
    // The server doesn't check timeOut > timeIn.
    if (now.getTime() <= new Date(record.timeIn).getTime()) {
      dispatch(showToast("Clock-out must be after the clock-in time. Edit the entry instead.", "error"));
      return;
    }
    const result = await dispatch(
      updateAttendance({ employeeId: employee.id, attendanceId: record.id, changes: { timeOut: now.toISOString() } }),
    );
    if (updateAttendance.fulfilled.match(result)) {
      dispatch(showToast(`${employee.name} clocked out at ${formatTime(now.toISOString())}.`, "success"));
    } else if (result.payload) dispatch(showToast(result.payload.message, "error"));
  }

  return { clockIn, clockOut };
}
