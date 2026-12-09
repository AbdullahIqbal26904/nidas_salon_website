"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { PlusIcon } from "@/components/ui/icons";
import { toDayString } from "@/lib/utils/dates";
import { isInReportRange } from "@/lib/utils/reportRange";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  buildCreateExpense,
  buildExpenseChanges,
  CATEGORY_NAME_MAX,
  categoryOptions,
  emptyExpenseForm,
  expenseToForm,
  mapExpenseCategoryErrors,
  mapExpenseErrors,
  sameName,
  validateExpense,
  type ExpenseFormValues,
} from "../expenseUtils";
import { createExpense, createExpenseCategory, isExpenseGone, selectExpenses, updateExpense } from "../expensesSlice";
import type { Expense } from "../types";

interface ExpenseFormModalProps {
  /** Omit to add a new expense. */
  expense?: Expense;
  onClose: () => void;
}

export default function ExpenseFormModal({ expense, onClose }: ExpenseFormModalProps) {
  const isEdit = !!expense;
  const dispatch = useAppDispatch();
  const { categories, filters } = useAppSelector(selectExpenses);
  const [values, setValues] = useState<ExpenseFormValues>(() =>
    expense ? expenseToForm(expense) : emptyExpenseForm(toDayString(new Date()), filters.categoryId),
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  const client = validateExpense(values);
  const server = mapExpenseErrors(apiError);
  const err = (k: keyof typeof client) => (submitted ? client[k] : undefined) ?? server.fields[k];
  const changes = isEdit ? buildExpenseChanges(expense, values) : null;
  // PUT needs at least one field.
  const hasChanges = !isEdit || Object.keys(changes!).length > 0;

  const set = <K extends keyof ExpenseFormValues>(key: K, value: ExpenseFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setApiError(null);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(client).length > 0 || !hasChanges) return;
    setSaving(true);
    setApiError(null);
    const result = isEdit
      ? await dispatch(updateExpense({ id: expense.id, changes: changes! }))
      : await dispatch(createExpense(buildCreateExpense(values)));
    setSaving(false);

    if (result.meta.requestStatus === "fulfilled") {
      const saved = result.payload as Expense;
      const outside = !isInReportRange(saved.spent_at, filters.range);
      dispatch(
        showToast(
          `${isEdit ? "Expense updated" : "Expense added"}.${outside ? " It's outside the dates you're viewing." : ""}`,
          "success",
        ),
      );
      onClose();
      return;
    }
    const error = (result.payload as ApiError | undefined) ?? { message: "Could not save the expense." };
    if (isExpenseGone(error)) {
      dispatch(showToast("This expense was already deleted. The list has been refreshed.", "error"));
      onClose();
      return;
    }
    setApiError(error);
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit expense" : "Add expense"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={saving} disabled={!hasChanges}>
            {isEdit ? "Save changes" : "Add expense"}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {server.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            {server.general}
          </p>
        )}
        <Input
          label="Amount (Rs)"
          type="number"
          inputMode="decimal"
          min="0.01"
          max="99999999.99"
          step="0.01"
          placeholder="0.00"
          autoFocus
          value={values.amount}
          onChange={(e) => set("amount", e.target.value)}
          onBlur={() => {
            // Tidy "3200.5" → "3200.50" so the 2-decimal format is visible.
            const n = Number(values.amount);
            if (values.amount && Number.isFinite(n) && /^\d+(\.\d{1,2})?$/.test(values.amount.trim())) set("amount", n.toFixed(2));
          }}
          error={err("amount")}
        />
        <Input label="Date" type="date" value={values.day} onChange={(e) => set("day", e.target.value)} error={err("day")} />

        <div className="sm:col-span-2">
          <CategoryField
            value={values.categoryId}
            onChange={(id) => set("categoryId", id)}
            error={err("categoryId")}
            options={categoryOptions(categories.items)}
            loading={categories.status === "loading" && categories.items.length === 0}
          />
        </div>

        <div className="sm:col-span-2">
          <Textarea
            label="Notes (optional)"
            rows={3}
            placeholder="e.g. Electricity bill for November"
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
            error={err("notes")}
          />
        </div>
      </form>
    </Modal>
  );
}

/** Category select with an inline "+ New category" that creates and selects it. */
function CategoryField({
  value,
  onChange,
  error,
  options,
  loading,
}: {
  value: string;
  onChange: (id: string) => void;
  error?: string;
  options: { value: string; label: string }[];
  loading: boolean;
}) {
  const dispatch = useAppDispatch();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const mapped = mapExpenseCategoryErrors(apiError);

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return setApiError({ message: "Validation failed", errors: { name: ["Enter a name."] } });
    // Names are unique case-insensitively: reuse the existing one instead of a 409.
    const existing = options.find((o) => sameName(o.label, trimmed));
    if (existing) {
      onChange(existing.value);
      setAdding(false);
      setName("");
      dispatch(showToast(`"${existing.label}" already exists, so it's selected.`, "info"));
      return;
    }
    setSaving(true);
    const result = await dispatch(createExpenseCategory({ name: trimmed }));
    setSaving(false);
    if (createExpenseCategory.fulfilled.match(result)) {
      onChange(result.payload.id);
      setAdding(false);
      setName("");
      dispatch(showToast(`Category "${result.payload.name}" added.`, "success"));
    } else {
      setApiError(result.payload ?? { message: "Could not add the category." });
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Select
            label="Category"
            placeholder={loading ? "Loading categories…" : options.length ? "Choose a category" : "No categories yet"}
            options={options}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            error={error}
          />
        </div>
        {!adding && (
          <Button type="button" variant="secondary" onClick={() => setAdding(true)} className={error ? "mb-5" : undefined}>
            <PlusIcon /> New category
          </Button>
        )}
      </div>

      {adding && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <Input
                aria-label="New category name"
                placeholder="e.g. Utilities"
                autoFocus
                maxLength={CATEGORY_NAME_MAX}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setApiError(null);
                }}
                onKeyDown={(e) => {
                  // Enter adds the category instead of submitting the expense form.
                  if (e.key === "Enter") {
                    e.preventDefault();
                    add();
                  }
                }}
                error={mapped.name}
                hint="Saved in Title Case."
              />
            </div>
            <Button type="button" onClick={add} loading={saving}>
              Add
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setAdding(false);
                setName("");
                setApiError(null);
              }}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
          {mapped.general && <p className="mt-2 text-xs text-red-600">{mapped.general}</p>}
        </div>
      )}
    </div>
  );
}
