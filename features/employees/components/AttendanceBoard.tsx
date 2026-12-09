"use client";

import { useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { ClockIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { useNow } from "@/lib/hooks/useNow";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { employeePath, formatDay, formatDuration, formatTime, minutesWorked, recordForDay, todayLocal } from "../employeeUtils";
import { fetchAttendance, fetchEmployees, selectEmployees } from "../employeesSlice";
import RoleBadge from "./RoleBadge";
import { useClock } from "../useClock";

/**
 * Today's clock-in / clock-out for every active employee. There's no
 * cross-employee "today" endpoint, so each active employee's attendance is
 * loaded and today's record (local day) is picked on the client.
 */
export default function AttendanceBoard() {
  const dispatch = useAppDispatch();
  const { list, attendance, busyIds } = useAppSelector(selectEmployees);
  const { clockIn, clockOut } = useClock();
  const now = useNow(30_000);
  const today = todayLocal(new Date(now));

  const active = useMemo(() => list.data.filter((e) => e.isActive).sort((a, b) => a.name.localeCompare(b.name)), [list.data]);
  const activeIds = active.map((e) => e.id).join(",");

  const refresh = useCallback(() => {
    dispatch(fetchEmployees());
  }, [dispatch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Load attendance for each active employee (salon-sized staff).
  useEffect(() => {
    if (!activeIds) return;
    for (const id of activeIds.split(",")) dispatch(fetchAttendance(id));
  }, [activeIds, dispatch]);

  const rows = active.map((employee) => ({
    employee,
    entry: attendance[employee.id],
    record: recordForDay(attendance[employee.id]?.data, today),
  }));
  const present = rows.filter((r) => r.record && !r.record.timeOut).length;
  const done = rows.filter((r) => r.record?.timeOut).length;

  return (
    <>
      <PageHeader
        title="Attendance"
        description={formatDay(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              refresh();
              for (const e of active) dispatch(fetchAttendance(e.id));
            }}
          >
            Refresh
          </Button>
        }
      />

      {list.status === "succeeded" && active.length > 0 && (
        <div className="mb-6 grid grid-cols-3 gap-4">
          {[
            { label: "In now", value: present, tone: "text-emerald-700" },
            { label: "Finished today", value: done, tone: "text-stone-900" },
            { label: "Not in yet", value: active.length - present - done, tone: "text-stone-500" },
          ].map((s) => (
            <Card key={s.label} className="p-4">
              <p className="text-sm text-stone-500">{s.label}</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${s.tone}`}>{s.value}</p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load employees"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={refresh}>
                Try again
              </Button>
            }
          />
        ) : list.status !== "succeeded" && list.data.length === 0 ? (
          <div className="flex justify-center py-16 text-stone-400">
            <Spinner />
          </div>
        ) : active.length === 0 ? (
          <EmptyState title="No active employees" description="Add employees to start tracking attendance." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map(({ employee, entry, record }) => {
              const busy = busyIds.includes(employee.id);
              const loading = !entry || (entry.status === "loading" && entry.data.length === 0);
              return (
                <li key={employee.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <Link href={employeePath(employee.id)} className="font-medium text-stone-900 hover:underline">
                      {employee.name}
                    </Link>
                    <div className="mt-1">
                      <RoleBadge role={employee.role} />
                    </div>
                  </div>
                  <div className="min-w-44 text-sm">
                    {loading ? (
                      <span className="text-stone-400">Loading…</span>
                    ) : entry?.status === "failed" ? (
                      <span className="text-red-600">Couldn&apos;t load attendance</span>
                    ) : !record ? (
                      <span className="text-stone-500">Not clocked in</span>
                    ) : !record.timeOut ? (
                      <span className="flex items-center gap-2">
                        <Badge tone="success">In since {formatTime(record.timeIn)}</Badge>
                        <span className="text-stone-500 tabular-nums">{formatDuration(minutesWorked(record, now))}</span>
                      </span>
                    ) : (
                      <span className="text-stone-700 tabular-nums">
                        {formatTime(record.timeIn)}–{formatTime(record.timeOut)} ·{" "}
                        <span className="font-medium">{formatDuration(minutesWorked(record))}</span>
                      </span>
                    )}
                  </div>
                  <div className="w-32 text-right">
                    {loading || entry?.status === "failed" ? null : !record ? (
                      <Button size="sm" loading={busy} onClick={() => clockIn(employee)} className="w-full">
                        {!busy && <ClockIcon className="size-3.5" />}
                        Clock in
                      </Button>
                    ) : !record.timeOut ? (
                      <Button size="sm" variant="secondary" loading={busy} onClick={() => clockOut(employee, record)} className="w-full">
                        Clock out
                      </Button>
                    ) : (
                      <span className="text-xs text-stone-400">Done for today</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
