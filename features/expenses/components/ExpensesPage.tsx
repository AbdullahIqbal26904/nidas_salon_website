"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DataTable, { type Column } from "@/components/ui/DataTable";
import IconButton from "@/components/ui/IconButton";
import { PencilIcon, PlusIcon, SearchIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import Pagination from "@/components/ui/Pagination";
import ReportRangeFilter from "@/components/ui/ReportRangeFilter";
import Select from "@/components/ui/Select";
import { selectIsOwner } from "@/features/auth/authSlice";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { describeReportRange } from "@/lib/utils/reportRange";
import { cn, formatDate } from "@/lib/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { categoryOptions, formatAmount } from "../expenseUtils";
import {
  buildExpenseQuery,
  deleteExpense,
  expenseFiltersChanged,
  expensePageChanged,
  fetchExpenseBreakdown,
  fetchExpenseCategories,
  fetchExpenses,
  isExpenseGone,
  selectExpenses,
} from "../expensesSlice";
import type { Expense } from "../types";
import CategoryBreakdownCard from "./CategoryBreakdownCard";
import ExpenseCategoriesManager from "./ExpenseCategoriesManager";
import ExpenseFormModal from "./ExpenseFormModal";

export default function ExpensesPage() {
  const dispatch = useAppDispatch();
  const isOwner = useAppSelector(selectIsOwner);
  const { filters, list, categories, breakdown, busyIds } = useAppSelector(selectExpenses);

  const [form, setForm] = useState<{ expense?: Expense } | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  // Search: debounced 300 ms; wait for the debounce to catch up so a reset isn't undone.
  const [input, setInput] = useState(filters.search);
  const debounced = useDebouncedValue(input, 300);
  useEffect(() => {
    if (debounced !== input) return;
    if (debounced.trim() !== filters.search.trim()) dispatch(expenseFiltersChanged({ search: debounced }));
  }, [debounced, input, filters.search, dispatch]);

  useEffect(() => {
    if (categories.status === "idle") dispatch(fetchExpenseCategories());
  }, [categories.status, dispatch]);

  // List: refetch on any filter change or mutation (list.version).
  const queryKey = JSON.stringify(buildExpenseQuery(filters));
  useEffect(() => {
    const request = dispatch(fetchExpenses());
    return () => request.abort();
  }, [queryKey, list.version, dispatch]);

  // Breakdown: only the range matters.
  const rangeKey = JSON.stringify(filters.range);
  useEffect(() => {
    const request = dispatch(fetchExpenseBreakdown());
    return () => request.abort();
  }, [rangeKey, list.version, dispatch]);

  const filtered = !!filters.categoryId || !!filters.search.trim();
  const selectedCategory = categories.items.find((c) => c.id === filters.categoryId);
  const loading = list.status === "loading";
  const deleteBusy = !!deleting && busyIds.includes(deleting.id);

  async function confirmDelete() {
    if (!deleting) return;
    const result = await dispatch(deleteExpense(deleting.id));
    setDeleting(null);
    if (deleteExpense.fulfilled.match(result)) dispatch(showToast("Expense deleted.", "success"));
    else if (result.payload && isExpenseGone(result.payload))
      dispatch(showToast("This expense was already deleted. The list has been refreshed.", "error"));
    else dispatch(showToast(result.payload?.message ?? "Could not delete the expense.", "error"));
  }

  const columns: Column<Expense>[] = [
    {
      key: "date",
      header: "Date",
      render: (e) => <span className="whitespace-nowrap">{formatDate(e.spent_at)}</span>,
    },
    { key: "category", header: "Category", render: (e) => <Badge>{e.category_name ?? "Uncategorised"}</Badge> },
    {
      key: "notes",
      header: "Notes",
      render: (e) =>
        e.notes ? (
          <span className="block max-w-xs truncate text-stone-600" title={e.notes}>
            {e.notes}
          </span>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    {
      key: "by",
      header: "Added by",
      render: (e) => <span className="text-stone-600">{e.created_by_name ?? "—"}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (e) => <span className="font-medium whitespace-nowrap tabular-nums">{formatAmount(e.amount)}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      className: "w-px",
      render: (e) => (
        <div className="flex justify-end gap-1.5">
          <IconButton label="Edit expense" icon={<PencilIcon />} disabled={busyIds.includes(e.id)} onClick={() => setForm({ expense: e })} />
          <IconButton label="Delete expense" tone="danger" icon={<TrashIcon />} disabled={busyIds.includes(e.id)} onClick={() => setDeleting(e)} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Expenses"
        description={describeReportRange(filters.range)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
              <TagIcon /> Categories
            </Button>
            <Button onClick={() => setForm({})}>
              <PlusIcon /> Add expense
            </Button>
          </>
        }
      />

      <Card className="mb-6 space-y-3 p-4">
        <ReportRangeFilter
          value={filters.range}
          onChange={(range) => dispatch(expenseFiltersChanged({ range }))}
          loading={loading}
          errors={list.rangeErrors}
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-56">
            <Select
              aria-label="Category"
              placeholder="All categories"
              options={categoryOptions(categories.items)}
              value={filters.categoryId}
              onChange={(e) => dispatch(expenseFiltersChanged({ categoryId: e.target.value }))}
            />
          </div>
          <label className="relative min-w-56 flex-1 sm:max-w-sm">
            <span className="sr-only">Search notes or category</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search notes or category…"
              className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/15 focus:outline-none"
            />
          </label>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setInput("");
                dispatch(expenseFiltersChanged({ categoryId: "", search: "" }));
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      <div className={cn("mb-6 grid gap-4 sm:grid-cols-3", loading && list.summary && "opacity-60 transition-opacity")}>
        <StatCard
          label="Total spent"
          value={list.summary ? formatAmount(list.summary.total_amount) : "—"}
          hint={filtered ? "Matching the filters" : "Whole date range"}
        />
        <StatCard
          label="Entries"
          value={list.summary ? list.summary.count.toLocaleString("en-PK") : "—"}
          hint={selectedCategory ? selectedCategory.name : filtered ? "Matching the filters" : "All categories"}
        />
        <StatCard
          label="Top category"
          value={breakdown.items[0]?.name ?? "—"}
          hint={breakdown.items[0] ? formatAmount(breakdown.items[0].total) : "No expenses yet"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          {list.error ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-red-700">
              <span>{list.error.message}</span>
              <Button variant="secondary" size="sm" onClick={() => dispatch(fetchExpenses())}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={list.items}
                rowKey={(e) => e.id}
                loading={loading || list.status === "idle"}
                maxHeight="calc(100dvh - 18rem)"
                emptyTitle={filtered ? "No expenses match" : "No expenses in this range"}
                emptyDescription={filtered ? "Try another category or search." : "Add one with “Add expense”."}
              />
              {list.pagination && (
                <Pagination
                  page={list.pagination.page}
                  limit={list.pagination.limit}
                  total={list.pagination.total}
                  totalPages={list.pagination.total_pages}
                  onPageChange={(p) => dispatch(expensePageChanged(p))}
                  disabled={loading}
                />
              )}
            </>
          )}
        </Card>

        <CategoryBreakdownCard
          items={breakdown.items}
          loading={breakdown.status === "loading" || breakdown.status === "idle"}
          error={breakdown.status === "failed" ? breakdown.error?.message : null}
          truncated={breakdown.truncated}
          selectedId={filters.categoryId}
          onSelect={(categoryId) => dispatch(expenseFiltersChanged({ categoryId }))}
          showIncomeLink={isOwner}
        />
      </div>

      {form && <ExpenseFormModal expense={form.expense} onClose={() => setForm(null)} />}
      {categoriesOpen && <ExpenseCategoriesManager onClose={() => setCategoriesOpen(false)} />}
      {deleting && (
        <ConfirmDialog
          open
          title="Delete expense?"
          confirmLabel="Delete"
          destructive
          loading={deleteBusy}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
          message={
            <>
              <span className="font-medium text-stone-900">{formatAmount(deleting.amount)}</span> for{" "}
              {deleting.category_name ?? "this category"} on {formatDate(deleting.spent_at)} will be deleted. This can&apos;t be
              undone.
            </>
          }
        />
      )}
    </>
  );
}
