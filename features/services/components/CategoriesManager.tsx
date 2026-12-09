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
import { createCategory, deleteCategory, selectServicesState, updateCategory } from "../servicesSlice";
import { CATEGORY_NAME_MAX, mapCategoryErrors } from "../serviceUtils";
import type { ServiceCategory } from "../types";

/** Add (category = undefined) or inline-edit one category. */
function CategoryForm({ category, onDone }: { category?: ServiceCategory; onDone: () => void }) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const mapped = mapCategoryErrors(error);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError({ message: "Validation failed", errors: { name: ["Name is required."] } });
    setSaving(true);
    setError(null);
    const result = category
      ? await dispatch(
          updateCategory({
            id: category.id,
            changes: {
              ...(name.trim() !== category.name && { name: name.trim() }),
              ...(description.trim() !== (category.description ?? "") && { description: description.trim() }),
            },
          }),
        )
      : await dispatch(createCategory({ name: name.trim(), ...(description.trim() && { description: description.trim() }) }));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      dispatch(showToast(category ? "Category updated." : "Category added.", "success"));
      if (!category) {
        setName("");
        setDescription("");
      }
      onDone();
    } else {
      setError((result.payload as ApiError | undefined) ?? { message: "Could not save the category." });
    }
  }

  const unchanged = !!category && name.trim() === category.name && description.trim() === (category.description ?? "");

  return (
    <form onSubmit={save} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
        <Input
          aria-label="Category name"
          placeholder="Name, e.g. Hair"
          value={name}
          maxLength={CATEGORY_NAME_MAX}
          autoFocus={!!category}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          error={mapped.name}
        />
        <Input aria-label="Description" placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      {mapped.general && <p className="text-xs text-red-600">{mapped.general}</p>}
      <div className="flex justify-end gap-2">
        {category && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" loading={saving} disabled={unchanged}>
          {category ? "Save" : (
            <>
              <PlusIcon className="size-3.5" />
              Add category
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export default function CategoriesManager({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const { categories } = useAppSelector(selectServicesState);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ServiceCategory | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const q = search.trim().toLowerCase();
  const rows = categories.items.filter((c) => !q || c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));

  return (
    <Modal open onClose={onClose} title="Service categories" size="lg">
      <div className="space-y-5">
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <p className="mb-2 text-sm font-medium text-stone-700">New category</p>
          <CategoryForm onDone={() => {}} />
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
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">{q ? "No categories match." : "No categories yet. Add one above."}</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
            {rows.map((c) => (
              <li key={c.id} className="px-3 py-2.5">
                {editingId === c.id ? (
                  <CategoryForm category={c} onDone={() => setEditingId(null)} />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-stone-900">{c.name}</p>
                      {c.description && <p className="truncate text-xs text-stone-500">{c.description}</p>}
                    </div>
                    <IconButton label={`Edit ${c.name}`} icon={<PencilIcon />} onClick={() => setEditingId(c.id)} />
                    <IconButton label={`Delete ${c.name}`} tone="danger" icon={<TrashIcon />} onClick={() => setDeleting(c)} />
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
          onConfirm={async () => {
            setDeleteBusy(true);
            const result = await dispatch(deleteCategory(deleting.id));
            setDeleteBusy(false);
            setDeleting(null);
            if (deleteCategory.fulfilled.match(result)) dispatch(showToast(`“${deleting.name}” deleted.`, "success"));
            else
              dispatch(
                showToast(
                  /services are linked/i.test(result.payload?.message ?? "")
                    ? `“${deleting.name}” still has services (including deactivated ones). Move them to another category or delete them first.`
                    : (result.payload?.message ?? "Could not delete the category."),
                  "error",
                ),
              );
          }}
          message={
            <>
              <span className="font-medium text-stone-900">{deleting.name}</span> will be deleted. Categories that still have services,
              including deactivated ones, can&apos;t be deleted.
            </>
          }
        />
      )}
    </Modal>
  );
}
