"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, CheckIcon, ClockIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { useNow } from "@/lib/hooks/useNow";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  EMPLOYEES_PATH,
  formatCnic,
  formatDay,
  formatDuration,
  formatTime,
  isoDatePart,
  minutesWorked,
  recordForDay,
  salaryNumber,
  sortAttendance,
  todayLocal,
  yearsSince,
} from "../employeeUtils";
import { fetchEmployee, selectAttendance, selectEmployeeEntry, selectEmployees } from "../employeesSlice";
import type { Attendance, Employee } from "../types";
import { useClock } from "../useClock";
import AttendanceEntryModal from "./AttendanceEntryModal";
import { DeleteEmployeeDialog, useSetActive } from "./EmployeeDialogs";
import EmployeeFormModal from "./EmployeeFormModal";
import RoleBadge from "./RoleBadge";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm text-stone-900">{children}</dd>
    </div>
  );
}

const monthLabel = (ym: string) =>
  new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

function AttendanceSection({ employee }: { employee: Employee }) {
  const entry = useAppSelector(selectAttendance(employee.id));
  const busy = useAppSelector(selectEmployees).busyIds.includes(employee.id);
  const now = useNow(60_000);
  const { clockIn, clockOut } = useClock();
  const [month, setMonth] = useState(() => todayLocal().slice(0, 7));
  const [editing, setEditing] = useState<Attendance | "new" | null>(null);

  const all = useMemo(() => sortAttendance(entry?.data ?? []), [entry?.data]);
  const months = useMemo(() => {
    const set = new Set(all.map((a) => isoDatePart(a.date).slice(0, 7)));
    set.add(todayLocal().slice(0, 7));
    return [...set].sort().reverse();
  }, [all]);
  // Month filter runs on the client (the API has no date filter).
  const rows = all.filter((a) => isoDatePart(a.date).startsWith(month));
  const totalMinutes = rows.reduce((sum, a) => sum + minutesWorked(a, now), 0);
  const today = recordForDay(all, todayLocal());

  return (
    <Card>
      <CardHeader
        title="Attendance"
        description={`${rows.length} ${rows.length === 1 ? "day" : "days"} · ${formatDuration(totalMinutes)} in ${monthLabel(month)}`}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-sm focus:outline-none"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
            {employee.isActive &&
              (today && !today.timeOut ? (
                <Button size="sm" variant="secondary" loading={busy} onClick={() => clockOut(employee, today)}>
                  Clock out
                </Button>
              ) : !today ? (
                <Button size="sm" variant="secondary" loading={busy} onClick={() => clockIn(employee)}>
                  <ClockIcon className="size-3.5" />
                  Clock in now
                </Button>
              ) : null)}
            <Button size="sm" onClick={() => setEditing("new")}>
              <PlusIcon className="size-3.5" />
              Add entry
            </Button>
          </div>
        }
      />
      {entry?.status === "loading" && !entry.data.length ? (
        <div className="flex justify-center py-10 text-stone-400">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="No attendance this month" description="Clock in from the attendance board, or add an entry." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs tracking-wide text-stone-500 uppercase">
                <th className="px-4 py-2.5 text-left font-medium">Date</th>
                <th className="px-4 py-2.5 text-left font-medium">In</th>
                <th className="px-4 py-2.5 text-left font-medium">Out</th>
                <th className="px-4 py-2.5 text-right font-medium">Hours</th>
                <th className="w-16 px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-2.5 whitespace-nowrap text-stone-900">
                    {formatDay(isoDatePart(a.date), { weekday: "short", day: "numeric", month: "short" })}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{formatTime(a.timeIn)}</td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {a.timeOut ? formatTime(a.timeOut) : <Badge tone="success">Clocked in</Badge>}
                  </td>
                  <td className={cn("px-4 py-2.5 text-right tabular-nums", !a.timeOut && "text-stone-500")}>
                    {formatDuration(minutesWorked(a, now))}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <IconButton label="Edit entry" icon={<PencilIcon />} onClick={() => setEditing(a)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <AttendanceEntryModal
          key={editing === "new" ? "new" : editing.id}
          employee={employee}
          record={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onEditRecord={(r) => setEditing(r)}
        />
      )}
    </Card>
  );
}

export default function EmployeeDetail({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const entry = useAppSelector(selectEmployeeEntry(id));
  const busy = useAppSelector(selectEmployees).busyIds.includes(id);
  const setActive = useSetActive();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);

  useEffect(() => {
    dispatch(fetchEmployee(id));
  }, [id, dispatch]);

  const back = (
    <Link href={EMPLOYEES_PATH} className="mb-4 inline-block text-sm text-stone-500 hover:text-stone-900">
      ← Employees
    </Link>
  );

  const employee = entry?.data;
  if (!employee) {
    if (entry?.status === "failed") {
      const notFound = entry.error?.status === 404 || entry.error?.status === 400;
      return (
        <>
          {back}
          <Card>
            <EmptyState
              title={notFound ? "Employee not found" : "Couldn't load this employee"}
              description={notFound ? undefined : entry.error?.message}
              action={
                !notFound && (
                  <Button variant="secondary" onClick={() => dispatch(fetchEmployee(id))}>
                    Try again
                  </Button>
                )
              }
            />
          </Card>
        </>
      );
    }
    return (
      <div className="flex justify-center py-20 text-stone-400">
        <Spinner />
      </div>
    );
  }

  const age = yearsSince(isoDatePart(employee.dateOfBirth));
  const tenure = yearsSince(isoDatePart(employee.hireDate));

  return (
    <>
      {back}
      <PageHeader
        title={employee.name}
        description={employee.isActive ? undefined : "No longer employed"}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              <PencilIcon />
              Edit
            </Button>
            {employee.isActive ? (
              <Button variant="dangerOutline" disabled={busy} onClick={() => setActive(employee, false)}>
                <BanIcon />
                Deactivate
              </Button>
            ) : (
              <Button variant="secondary" disabled={busy} onClick={() => setActive(employee, true)}>
                <CheckIcon />
                Reactivate
              </Button>
            )}
            <Button variant="dangerOutline" aria-label="Delete employee" disabled={busy} onClick={() => setDialog("delete")}>
              <TrashIcon />
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <div className="mb-5 flex items-center gap-2">
            <RoleBadge role={employee.role} />
            <Badge tone={employee.isActive ? "success" : "neutral"}>{employee.isActive ? "Active" : "Inactive"}</Badge>
          </div>
          <dl className="space-y-4">
            <Field label="Phone">
              <span className="tabular-nums">{employee.phone}</span>
            </Field>
            <Field label="CNIC">
              <span className="font-mono">{formatCnic(employee.cnic)}</span>
            </Field>
            <Field label="Monthly salary">{formatCurrency(salaryNumber(employee.salary))}</Field>
            <Field label="Date of birth">
              {formatDay(isoDatePart(employee.dateOfBirth))}
              {age !== null && <span className="text-stone-500"> · {age} years</span>}
            </Field>
            <Field label="Hired">
              {formatDay(isoDatePart(employee.hireDate))}
              {tenure !== null && tenure >= 1 && <span className="text-stone-500"> · {tenure} {tenure === 1 ? "year" : "years"}</span>}
            </Field>
            <Field label="Address">{employee.address || <span className="text-stone-400">Not provided</span>}</Field>
          </dl>
        </Card>
        <div className="lg:col-span-2">
          <AttendanceSection employee={employee} />
        </div>
      </div>

      {dialog === "edit" && <EmployeeFormModal employee={employee} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteEmployeeDialog employee={employee} onClose={() => setDialog(null)} onDeleted={() => router.replace(EMPLOYEES_PATH)} />
      )}
    </>
  );
}
