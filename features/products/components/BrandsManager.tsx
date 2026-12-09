"use client";

import { useEffect, useState } from "react";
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
import { BRAND_IN_USE_MESSAGE, BRAND_NAME_MAX, CONTACT_MAX, isBrandGone, isBrandInUse, mapBrandErrors, sameName } from "../productUtils";
import { createBrand, deleteBrand, fetchBrands, selectProducts, updateBrand } from "../productsSlice";
import type { Brand } from "../types";

function BrandForm({ brand, all, onDone }: { brand?: Brand; all: Brand[]; onDone: () => void }) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(brand?.name ?? "");
  const [contact, setContact] = useState(brand?.contact_person ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const mapped = mapBrandErrors(error);

  const changes = brand
    ? {
        ...(name.trim() !== brand.name && { name: name.trim() }),
        ...(contact.trim() !== (brand.contact_person ?? "") && { contact_person: contact.trim() }),
      }
    : null;
  const unchanged = !!changes && Object.keys(changes).length === 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError({ message: "Validation failed", errors: { name: ["Name is required."] } });
    if (all.some((b) => b.id !== brand?.id && sameName(b.name, trimmed))) {
      return setError({ message: "Brand name already exists", status: 409 });
    }
    setSaving(true);
    setError(null);
    const result = brand
      ? await dispatch(updateBrand({ id: brand.id, changes: changes! }))
      : await dispatch(createBrand({ name: trimmed, ...(contact.trim() && { contact_person: contact.trim() }) }));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      dispatch(showToast(brand ? "Brand updated." : "Brand added.", "success"));
      if (!brand) {
        setName("");
        setContact("");
      }
      onDone();
      return;
    }
    const apiError = (result.payload as ApiError | undefined) ?? { message: "Could not save the brand." };
    if (isBrandGone(apiError)) {
      dispatch(showToast("This brand was already deleted. The list has been refreshed.", "error"));
      onDone();
      return;
    }
    setError(apiError);
  }

  return (
    <form onSubmit={save} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label="Brand name"
          placeholder="Brand name"
          maxLength={BRAND_NAME_MAX}
          autoFocus={!!brand}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          error={mapped.name}
        />
        <Input
          aria-label="Contact person"
          placeholder="Contact person (optional)"
          maxLength={CONTACT_MAX}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          error={mapped.contact}
        />
      </div>
      {mapped.general && <p className="text-xs text-red-600">{mapped.general}</p>}
      <div className="flex justify-end gap-2">
        {brand && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" loading={saving} disabled={unchanged}>
          {brand ? (
            "Save"
          ) : (
            <>
              <PlusIcon className="size-3.5" /> Add brand
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export default function BrandsManager({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const { brands, busyIds } = useAppSelector(selectProducts);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Brand | null>(null);

  useEffect(() => {
    if (brands.status === "idle") dispatch(fetchBrands());
  }, [brands.status, dispatch]);

  const q = search.trim().toLowerCase();
  const rows = brands.items.filter((b) => !q || b.name.toLowerCase().includes(q) || b.contact_person?.toLowerCase().includes(q));

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    const result = await dispatch(deleteBrand(target.id));
    setDeleting(null);
    if (deleteBrand.fulfilled.match(result)) dispatch(showToast(`“${target.name}” deleted.`, "success"));
    else if (isBrandInUse(result.payload)) dispatch(showToast(BRAND_IN_USE_MESSAGE, "error"));
    else if (isBrandGone(result.payload)) dispatch(showToast("This brand was already deleted. The list has been refreshed.", "error"));
    else dispatch(showToast(result.payload?.message ?? "Could not delete the brand.", "error"));
  }

  return (
    <Modal open onClose={onClose} title="Brands" size="lg">
      <div className="space-y-5">
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <p className="mb-2 text-sm font-medium text-stone-700">New brand</p>
          <BrandForm all={brands.items} onDone={() => {}} />
        </div>
        <label className="relative block">
          <span className="sr-only">Search brands</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${brands.items.length} brands…`}
            className="h-9 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:outline-none"
          />
        </label>
        {brands.status === "loading" && brands.items.length === 0 ? (
          <div className="flex justify-center py-8 text-stone-400">
            <Spinner />
          </div>
        ) : brands.status === "failed" && brands.items.length === 0 ? (
          <div className="py-6 text-center text-sm text-stone-500">
            <p>{brands.error?.message}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => dispatch(fetchBrands())}>
              Try again
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">{q ? "No brands match." : "No brands yet. Add one above."}</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200">
            {rows.map((b) => (
              <li key={b.id} className="px-3 py-2.5">
                {editingId === b.id ? (
                  <BrandForm brand={b} all={brands.items} onDone={() => setEditingId(null)} />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-stone-900">{b.name}</p>
                      {b.contact_person && <p className="truncate text-xs text-stone-500">Contact: {b.contact_person}</p>}
                    </div>
                    <IconButton label={`Edit ${b.name}`} icon={<PencilIcon />} disabled={busyIds.includes(b.id)} onClick={() => setEditingId(b.id)} />
                    <IconButton
                      label={`Delete ${b.name}`}
                      tone="danger"
                      icon={<TrashIcon />}
                      disabled={busyIds.includes(b.id)}
                      onClick={() => setDeleting(b)}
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
          title="Delete brand?"
          confirmLabel="Delete"
          destructive
          loading={busyIds.includes(deleting.id)}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
          message={
            <>
              <span className="font-medium text-stone-900">{deleting.name}</span> will be deleted. A brand that still has products
              can&apos;t be deleted.
            </>
          }
        />
      )}
    </Modal>
  );
}
