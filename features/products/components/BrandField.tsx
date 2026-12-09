"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { PlusIcon } from "@/components/ui/icons";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { BRAND_NAME_MAX, mapBrandErrors, sameName } from "../productUtils";
import { createBrand, selectProducts } from "../productsSlice";

/** Brand select with an inline "+ New brand" that creates and selects it. */
export default function BrandField({ value, onChange, error }: { value: string; onChange: (id: string) => void; error?: string }) {
  const dispatch = useAppDispatch();
  const { brands } = useAppSelector(selectProducts);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const mapped = mapBrandErrors(apiError);

  function close() {
    setAdding(false);
    setName("");
    setApiError(null);
  }

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return setApiError({ message: "Validation failed", errors: { name: ["Enter a name."] } });
    // Brand names are unique case-insensitively: pick the existing one instead of a 409.
    const existing = brands.items.find((b) => sameName(b.name, trimmed));
    if (existing) {
      onChange(existing.id);
      close();
      dispatch(showToast(`"${existing.name}" already exists, so it's selected.`, "info"));
      return;
    }
    setSaving(true);
    const result = await dispatch(createBrand({ name: trimmed }));
    setSaving(false);
    if (createBrand.fulfilled.match(result)) {
      onChange(result.payload.id);
      close();
      dispatch(showToast(`Brand "${result.payload.name}" added.`, "success"));
    } else {
      setApiError(result.payload ?? { message: "Could not add the brand." });
    }
  }

  const loading = brands.status === "loading" && brands.items.length === 0;

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Select
            label="Brand"
            placeholder={loading ? "Loading brands…" : brands.items.length ? "Choose a brand" : "No brands yet"}
            options={brands.items.map((b) => ({ value: b.id, label: b.name }))}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            error={error}
          />
        </div>
        {!adding && (
          <Button type="button" variant="secondary" onClick={() => setAdding(true)} className={error ? "mb-5" : undefined}>
            <PlusIcon /> New brand
          </Button>
        )}
      </div>
      {adding && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <Input
                aria-label="New brand name"
                placeholder="e.g. L'Oréal"
                autoFocus
                maxLength={BRAND_NAME_MAX}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setApiError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    add();
                  }
                }}
                error={mapped.name}
              />
            </div>
            <Button type="button" onClick={add} loading={saving}>
              Add
            </Button>
            <Button type="button" variant="ghost" onClick={close} disabled={saving}>
              Cancel
            </Button>
          </div>
          {mapped.general && <p className="mt-2 text-xs text-red-600">{mapped.general}</p>}
        </div>
      )}
    </div>
  );
}
