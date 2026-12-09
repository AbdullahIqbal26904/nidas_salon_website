"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import { BanIcon, CheckIcon, EyeIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import { cn, formatCurrency } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ROLES, employeePath, formatDay, isoDatePart, salaryNumber } from "../employeeUtils";
import {
  EMPLOYEES_PAGE_SIZE,
  employeeFiltersChanged,
  employeePageChanged,
  fetchEmployees,
  filterEmployees,
  selectEmployees,
  type EmployeeFilters,
} from "../employeesSlice";
import type { Employee, EmployeeRole } from "../types";
import { DeleteEmployeeDialog, useSetActive } from "./EmployeeDialogs";
import EmployeeFormModal from "./EmployeeFormModal";
import RoleBadge from "./RoleBadge";

type Dialog = { type: "create" } | { type: "edit" | "delete"; employee: Employee } | null;

export default function EmployeesPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { list, filters, busyIds } = useAppSelector(selectEmployees);
  const setActive = useSetActive();
  const [dialog, setDialog] = useState<Dialog>(null);

  useEffect(() => {
    dispatch(fetchEmployees());
  }, [dispatch]);

  // The API has no search/filter/sort/pagination: all of it happens here.
  const rows = useMemo(() => filterEmployees(list.data, filters), [list.data, filters]);
  const counts = useMemo(
    () => ({ active: list.data.filter((e) => e.isActive).length, inactive: list.data.filter((e) => !e.isActive).length }),
    [list.data],
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / EMPLOYEES_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const pageRows = rows.slice((page - 1) * EMPLOYEES_PAGE_SIZE, page * EMPLOYEES_PAGE_SIZE);
  const payroll = rows.filter((e) => e.isActive).reduce((sum, e) => sum + salaryNumber(e.salary), 0);

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Name",
      render: (e) => (
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-600">
            {e.name
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0])
              .join("")}
          </span>
          <span className="font-medium text-stone-900">{e.name}</span>
        </div>
      ),
    },
    { key: "role", header: "Role", render: (e) => <RoleBadge role={e.role} /> },
    { key: "phone", header: "Phone", className: "hidden md:table-cell", render: (e) => <span className="tabular-nums">{e.phone}</span> },
    {
      key: "salary",
      header: "Salary",
      align: "right",
      className: "whitespace-nowrap",
      render: (e) => <span className="tabular-nums">{formatCurrency(salaryNumber(e.salary))}</span>,
    },
    {
      key: "hired",
      header: "Hired",
      className: "hidden lg:table-cell whitespace-nowrap",
      render: (e) => <span className="text-stone-600">{formatDay(isoDatePart(e.hireDate))}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-44",
      render: (e) => {
        const busy = busyIds.includes(e.id);
        return (
          <div className="flex justify-end gap-2" onClick={(ev) => ev.stopPropagation()}>
            <IconButton label="View" icon={<EyeIcon />} onClick={() => router.push(employeePath(e.id))} />
            <IconButton label="Edit" icon={<PencilIcon />} disabled={busy} onClick={() => setDialog({ type: "edit", employee: e })} />
            {e.isActive ? (
              <IconButton label="Deactivate (has left)" tone="danger" icon={<BanIcon />} disabled={busy} onClick={() => setActive(e, false)} />
            ) : (
              <IconButton label="Reactivate" tone="success" icon={<CheckIcon />} disabled={busy} onClick={() => setActive(e, true)} />
            )}
            <IconButton label="Delete permanently" tone="danger" icon={<TrashIcon />} disabled={busy} onClick={() => setDialog({ type: "delete", employee: e })} />
          </div>
        );
      },
    },
  ];

  const tabs: { value: EmployeeFilters["tab"]; label: string; count: number }[] = [
    { value: "active", label: "Active", count: counts.active },
    { value: "inactive", label: "Inactive", count: counts.inactive },
  ];

  return (
    <>
      <PageHeader
        title="Employees"
        description="Staff records and attendance."
        actions={
          <Button onClick={() => setDialog({ type: "create" })}>
            <PlusIcon />
            Add employee
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
          <div role="tablist" aria-label="Employment status" className="inline-flex rounded-lg bg-stone-100 p-1">
            {tabs.map((t) => (
              <button
                key={t.value}
                role="tab"
                aria-selected={filters.tab === t.value}
                onClick={() => dispatch(employeeFiltersChanged({ tab: t.value }))}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  filters.tab === t.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
                )}
              >
                {t.label}
                <span className="text-xs text-stone-400 tabular-nums">{t.count}</span>
              </button>
            ))}
          </div>
          <label className="relative min-w-56 flex-1 sm:max-w-xs">
            <span className="sr-only">Search employees</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => dispatch(employeeFiltersChanged({ search: e.target.value }))}
              placeholder="Name, phone or CNIC…"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </label>
          <div className="w-40">
            <Select
              aria-label="Filter by role"
              options={[{ value: "all", label: "All roles" }, ...ROLES]}
              value={filters.role}
              onChange={(e) => dispatch(employeeFiltersChanged({ role: e.target.value as EmployeeRole | "all" }))}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Sort by"
              options={[
                { value: "name", label: "Sort: Name (A–Z)" },
                { value: "hireDate", label: "Sort: Newest hire" },
              ]}
              value={filters.sort}
              onChange={(e) => dispatch(employeeFiltersChanged({ sort: e.target.value as EmployeeFilters["sort"] }))}
            />
          </div>
        </div>

        {filters.tab === "active" && rows.length > 0 && (
          <p className="border-b border-stone-200 bg-stone-50/60 px-4 py-2.5 text-sm text-stone-600">
            <span className="font-medium text-stone-900 tabular-nums">{rows.length}</span> {rows.length === 1 ? "employee" : "employees"} ·
            monthly salaries <span className="font-medium text-stone-900 tabular-nums">{formatCurrency(payroll)}</span>
          </p>
        )}

        {list.status === "failed" ? (
          <EmptyState
            title="Couldn't load employees"
            description={list.error?.message}
            action={
              <Button variant="secondary" onClick={() => dispatch(fetchEmployees())}>
                Try again
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={pageRows}
            rowKey={(e) => e.id}
            loading={list.status === "loading" || list.status === "idle"}
            maxHeight="max(18rem, calc(100dvh - 24rem))"
            onRowClick={(e) => router.push(employeePath(e.id))}
            emptyTitle={
              filters.search || filters.role !== "all"
                ? "No employees match"
                : filters.tab === "active"
                  ? "No employees yet"
                  : "No inactive employees"
            }
            emptyDescription={filters.tab === "active" && !filters.search && filters.role === "all" ? "Add your staff to track attendance." : undefined}
          />
        )}

        {rows.length > EMPLOYEES_PAGE_SIZE && (
          <Pagination
            page={page}
            limit={EMPLOYEES_PAGE_SIZE}
            total={rows.length}
            totalPages={totalPages}
            onPageChange={(p) => dispatch(employeePageChanged(p))}
          />
        )}
      </Card>

      {dialog?.type === "create" && <EmployeeFormModal onClose={() => setDialog(null)} />}
      {dialog?.type === "edit" && <EmployeeFormModal employee={dialog.employee} onClose={() => setDialog(null)} />}
      {dialog?.type === "delete" && <DeleteEmployeeDialog employee={dialog.employee} onClose={() => setDialog(null)} />}
    </>
  );
}
