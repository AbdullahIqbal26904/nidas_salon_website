"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import {
  buildCreateProduct,
  buildProductChanges,
  emptyProductForm,
  isProductGone,
  mapProductErrors,
  NAME_MAX,
  PRODUCT_TYPES,
  productToForm,
  SKU_MAX,
  validateProduct,
  type ProductFormValues,
} from "../productUtils";
import { createProduct, fetchBrands, selectProducts, updateProduct } from "../productsSlice";
import type { Product } from "../types";
import BrandField from "./BrandField";

interface ProductFormModalProps {
  product?: Product;
  onClose: () => void;
  onSaved?: (product: Product) => void;
}

export default function ProductFormModal({ product, onClose, onSaved }: ProductFormModalProps) {
  const isEdit = !!product;
  const dispatch = useAppDispatch();
  const { brands, filters } = useAppSelector(selectProducts);
  const [values, setValues] = useState<ProductFormValues>(() => (product ? productToForm(product) : emptyProductForm(filters.brandId)));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (brands.status === "idle") dispatch(fetchBrands());
  }, [brands.status, dispatch]);

  const client = validateProduct(values, isEdit);
  const server = mapProductErrors(apiError);
  const err = (k: keyof ProductFormValues) => (submitted ? client[k] : undefined) ?? server.fields[k];
  const changes = isEdit ? buildProductChanges(product, values) : null;
  const hasChanges = !isEdit || Object.keys(changes!).length > 0;

  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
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
      ? await dispatch(updateProduct({ id: product.id, changes: changes! }))
      : await dispatch(createProduct(buildCreateProduct(values)));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      const saved = result.payload as Product;
      dispatch(showToast(isEdit ? "Product updated." : `"${saved.name}" added.`, "success"));
      onSaved?.(saved);
      onClose();
      return;
    }
    const error = (result.payload as ApiError | undefined) ?? { message: "Could not save the product." };
    if (isProductGone(error)) {
      dispatch(showToast("This product was already deleted.", "error"));
      onClose();
      return;
    }
    setApiError(error);
  }

  const typeHint = PRODUCT_TYPES.find((t) => t.value === values.productType)?.hint;

  return (
    <Modal
      open
      size="lg"
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit product" : "Add product"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" loading={saving} disabled={!hasChanges}>
            {isEdit ? "Save changes" : "Add product"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {server.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            {server.general}
          </p>
        )}
        <div className="sm:col-span-2">
          <BrandField value={values.brandId} onChange={(id) => set("brandId", id)} error={err("brandId")} />
        </div>
        <Input
          label="Name"
          maxLength={NAME_MAX}
          autoFocus={!isEdit}
          placeholder="e.g. Argan Oil Serum 100ml"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          error={err("name")}
        />
        <Input
          label="SKU"
          maxLength={SKU_MAX}
          placeholder="e.g. LOR-ARG-100"
          value={values.sku}
          onChange={(e) => set("sku", e.target.value)}
          error={err("sku")}
          className="font-mono"
        />
        <div>
          <Select
            label="Type"
            placeholder="Choose a type"
            options={PRODUCT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            value={values.productType}
            onChange={(e) => set("productType", e.target.value as ProductFormValues["productType"])}
            error={err("productType")}
          />
          {typeHint && !err("productType") && (
            <p className="mt-1.5 text-xs text-stone-500">
              {typeHint}
              {values.productType === "retail" ? ". Only retail products can go on orders and bookings." : "."}
            </p>
          )}
        </div>
        <Input
          label="Cost price (Rs)"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={values.costPrice}
          onChange={(e) => set("costPrice", e.target.value)}
          error={err("costPrice")}
          hint={values.productType === "retail" && !isEdit ? "The POS charges this until you record a counter sale with a price." : undefined}
        />
        <Input
          label="Reorder level"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={values.reorderLevel}
          onChange={(e) => set("reorderLevel", e.target.value)}
          error={err("reorderLevel")}
          hint="Flagged as low at or below this. 0 = never."
        />
        {isEdit ? (
          <div className="rounded-lg bg-stone-50 px-3 py-2.5 text-sm text-stone-600">
            To change stock, use <span className="font-medium text-stone-900">Stock</span> on the product. It keeps a history.
          </div>
        ) : (
          <Input
            label="Opening stock"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={values.openingStock}
            onChange={(e) => set("openingStock", e.target.value)}
            error={err("openingStock")}
            hint="Up to 3 decimals."
          />
        )}
        <div className="sm:col-span-2">
          <Textarea
            label="Description (optional)"
            rows={2}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            error={err("description")}
          />
        </div>
      </form>
    </Modal>
  );
}
