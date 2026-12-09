"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import IconButton from "@/components/ui/IconButton";
import { PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/ui/icons";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { CATEGORY_IN_USE_MESSAGE, CATEGORY_NAME_MAX, isCategoryInUse, mapExpenseCategoryErrors, sameName } from "../expenseUtils";
import {
  createExpenseCategory,
  deleteExpenseCategory,
  fetchExpenseCategories,
  isCategoryGone,
  selectExpenses,
  updateExpenseCategory,
} from "../expensesSlice";
import type { ExpenseCategory } from "../types";

/** Add (no category) or inline-edit one category. Sends only changed fields; "" clears the description. */
function CategoryForm({ category, all, onDone }: { category?: ExpenseCategory; all: ExpenseCategory[]; onDone: () => void }) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const mapped = mapExpenseCategoryErrors(error);

  const changes = category
    ? {
        ...(name.trim() !== category.name && { name: name.trim() }),
        ...(description.trim() !== (category.description ?? "") && { description: description.trim() }),
      }
    : null;
  const unchanged = !!changes && Object.keys(changes).length === 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError({ message: "Validation failed", errors: { name: ["Name is required."] } });
    // Same check the server makes (case-insensitive), without the round trip.
    if (all.some((c) => c.id !== category?.id && sameName(c.name, trimmed))) {
      return setError({ message: "Expense category name already exists", status: 409 });
    }
    setSaving(true);
    setError(null);
    const result = category
      ? await dispatch(updateExpenseCategory({ id: category.id, changes: changes! }))
      : await dispatch(createExpenseCategory({ name: trimmed, ...(description.trim() && { description: description.trim() }) }));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      dispatch(showToast(category ? "Category updated." : "Category added.", "success"));
      if (!category) {
        setName("");
        setDescription("");
      }
      onDone();
      return;
    }
    const apiError = (result.payload as ApiError | undefined) ?? { message: "Could not save the category." };
    if (isCategoryGone(apiError)) {
      dispatch(showToast("This category was already deleted. The list has been refreshed.", "error"));
      onDone();
      return;
    }
    setError(apiError);
  }

  return (
    <form onSubmit={save} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
        <Input
          aria-label="Category name"
          placeholder="Name, e.g. Utilities"
          value={name}
          maxLength={CATEGORY_NAME_MAX}
          autoFocus={!!category}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          error={mapped.name}
        />
        <Input
          aria-label="Description"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={mapped.description}
        />
      </div>
      {mapped.general && <p className="text-xs text-red-600">{mapped.general}</p>}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-stone-500">Names are saved in Title Case.</p>
        <div className="flex gap-2">
          {category && (
            <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={saving}>
              Cancel
            </Button>
          )}
          <Button type="submit" size="sm" loading={saving} disabled={unchanged}>
            {category ? (
              "Save"
            ) : (
              <>
                <PlusIcon className="size-3.5" />
                Add category
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function ExpenseCategoriesManager({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const { categories, busyIds } = useAppSelector(selectExpenses);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ExpenseCategory | null>(null);

  const q = search.trim().toLowerCase();
  const rows = categories.items.filter((c) => !q || c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
  const deleteBusy = !!deleting && busyIds.includes(deleting.id);

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    const result = await dispatch(deleteExpenseCategory(target.id));
    setDeleting(null);
    if (deleteExpenseCategory.fulfilled.match(result)) {
      dispatch(showToast(`“${target.name}” deleted.`, "success"));
    } else if (isCategoryInUse(result.payload)) {
      dispatch(showToast(CATEGORY_IN_USE_MESSAGE, "error"));
    } else if (result.payload && isCategoryGone(result.payload)) {
      dispatch(showToast("This category was already deleted. The list has been refreshed.", "error"));
    } else {
      dispatch(showToast(result.payload?.message ?? "Could not delete the category.", "error"));
    }
  }

  return (
    <Modal open onClose={onClose} title="Expense categories" size="lg">
      <div className="space-y-5">
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <p className="mb-2 text-sm font-medium text-stone-700">New category</p>
          <CategoryForm all={categories.items} onDone={() => {}} />
        </div>

        <label className="relative block">
          <span className="sr-only">Search categories</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${categories.items.length} categories…`}
            className="h-9 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:outline-none"
          />
        </label>

        {categories.status === "loading" && categories.items.length === 0 ? (
          <div className="flex justify-center py-8 text-stone-400">
            <Spinner />
          </div>
        ) : categories.status === "failed" && categories.items.length === 0 ? (
          <div className="py-6 text-center text-sm text-stone-500">
            <p>{categories.error?.message}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => dispatch(fetchExpenseCategories())}>
              Try again
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">{q ? "No categories match." : "No categories yet. Add one above."}</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200">
            {rows.map((c) => (
              <li key={c.id} className="px-3 py-2.5">
                {editingId === c.id ? (
                  <CategoryForm category={c} all={categories.items} onDone={() => setEditingId(null)} />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-stone-900">{c.name}</p>
                      {c.description && <p className="truncate text-xs text-stone-500">{c.description}</p>}
                    </div>
                    <IconButton
                      label={`Edit ${c.name}`}
                      icon={<PencilIcon />}
                      disabled={busyIds.includes(c.id)}
                      onClick={() => setEditingId(c.id)}
                    />
                    <IconButton
                      label={`Delete ${c.name}`}
                      tone="danger"
                      icon={<TrashIcon />}
                      disabled={busyIds.includes(c.id)}
                      onClick={() => setDeleting(c)}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {deleting && (
        <ConfirmDialog
          open
          title="Delete category?"
          confirmLabel="Delete"
          destructive
          loading={deleteBusy}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
          message={
            <>
              <span className="font-medium text-stone-900">{deleting.name}</span> will be deleted. A category that still has expenses
              can&apos;t be deleted.
            </>
          }
        />
      )}
    </Modal>
  );
}
