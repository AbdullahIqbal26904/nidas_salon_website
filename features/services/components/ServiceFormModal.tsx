"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import type { ApiError } from "@/types/api";
import { createService, fetchCategories, selectServicesState, updateService } from "../servicesSlice";
import { PRICE_MAX, SERVICE_NAME_MAX, mapServiceErrors, normalizeImageUrl } from "../serviceUtils";
import type { CreateServiceBody, Service, UpdateServiceBody } from "../types";
import ServiceThumb from "./ServiceThumb";

interface ServiceFormModalProps {
  /** Present = edit mode. Pre-filled from row data: GET /:id 404s for deactivated services. */
  service?: Service;
  onClose: () => void;
  onManageCategories: () => void;
}

export default function ServiceFormModal({ service, onClose, onManageCategories }: ServiceFormModalProps) {
  const isEdit = !!service;
  const dispatch = useAppDispatch();
  const { categories } = useAppSelector(selectServicesState);

  const [name, setName] = useState(service?.name ?? "");
  const [categoryId, setCategoryId] = useState(service?.category_id ?? "");
  const [price, setPrice] = useState(service ? String(service.price) : "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [imageUrl, setImageUrl] = useState(service?.image_url ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);

  // An image URL can be replaced but never cleared once set.
  const imageLocked = isEdit && !!service.image_url;
  const priceValue = Math.round(Number(price) * 100) / 100;
  const image = imageUrl.trim() ? normalizeImageUrl(imageUrl) : null;
  const previewUrl = image && "url" in image ? image.url : "";

  const client = {
    name: !name.trim() ? "Name is required." : undefined,
    category: !categoryId ? "Pick a category." : undefined,
    price:
      price.trim() === "" || !Number.isFinite(priceValue) || priceValue <= 0
        ? "Enter a price above 0."
        : priceValue > PRICE_MAX
          ? "That price is too large."
          : undefined,
    image: image && "error" in image ? image.error : imageLocked && !imageUrl.trim() ? "The image can't be removed once set. Paste a new URL instead." : undefined,
  };
  const server = mapServiceErrors(apiError);
  const errors = {
    name: (submitted ? client.name : undefined) ?? server.name,
    category: (submitted ? client.category : undefined) ?? server.category,
    price: (submitted ? client.price : undefined) ?? server.price,
    image: (submitted || imageUrl ? client.image : undefined) ?? server.image,
    description: server.description,
  };

  const changes: UpdateServiceBody = {};
  if (isEdit) {
    if (name.trim() !== service.name) changes.name = name.trim();
    if (categoryId !== service.category_id) changes.category_id = categoryId;
    if (priceValue !== service.price) changes.price = priceValue;
    if (description.trim() !== (service.description ?? "")) changes.description = description.trim();
    if (previewUrl && previewUrl !== service.image_url) changes.image_url = previewUrl;
  }
  const hasChanges = !isEdit || Object.keys(changes).length > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    if (Object.values(client).some(Boolean) || !hasChanges) return;

    const body: CreateServiceBody = {
      name: name.trim(),
      category_id: categoryId,
      price: priceValue,
      ...(description.trim() && { description: description.trim() }),
      ...(previewUrl && { image_url: previewUrl }),
    };
    setSaving(true);
    const result = isEdit ? await dispatch(updateService({ id: service.id, changes })) : await dispatch(createService(body));
    setSaving(false);
    if (result.meta.requestStatus === "fulfilled") {
      const saved = result.payload as Service;
      dispatch(showToast(isEdit ? "Service updated." : `“${saved.name}” added.`, "success"));
      onClose();
      return;
    }
    const error = (result.payload as ApiError | undefined) ?? { message: "Could not save the service." };
    setApiError(error);
    if (/service category not found/i.test(error.message)) dispatch(fetchCategories());
  }

  return (
    <Modal
      open
      onClose={saving ? () => {} : onClose}
      title={isEdit ? "Edit service" : "Add service"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="service-form" loading={saving} disabled={!hasChanges}>
            {isEdit ? "Save changes" : "Add service"}
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={save} className="flex flex-col gap-4" noValidate>
        {server.general && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {server.general}
          </p>
        )}
        {isEdit && !service.is_active && (
          <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-600">
            This service is deactivated. Saving keeps it deactivated; use Reactivate to sell it again.
          </p>
        )}
        <Input
          label="Name"
          value={name}
          maxLength={SERVICE_NAME_MAX}
          autoFocus={!isEdit}
          onChange={(e) => {
            setName(e.target.value);
            setApiError(null);
          }}
          error={errors.name}
          hint="Saved in Title Case. Must be unique."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Select
              label="Category"
              placeholder={categories.status === "loading" ? "Loading…" : "Select a category"}
              options={categories.items.map((c) => ({ value: c.id, label: c.name }))}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              error={errors.category}
            />
            <button type="button" onClick={onManageCategories} className="mt-1 text-xs font-medium text-stone-500 hover:text-stone-900">
              Manage categories
            </button>
          </div>
          <Input
            label="Price (PKR)"
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={errors.price}
            hint={isEdit ? "Past orders and bookings keep their old price." : undefined}
          />
        </div>
        <Textarea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} hint="Optional." />
        <div className="flex items-start gap-3">
          <ServiceThumb url={previewUrl} name={name || "?"} className="mt-7 size-16" />
          <div className="min-w-0 flex-1">
            <Input
              label="Image URL"
              type="url"
              inputMode="url"
              placeholder="https://example.com/hair-spa.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              onBlur={() => previewUrl && previewUrl !== imageUrl && setImageUrl(previewUrl)}
              error={errors.image}
              hint={imageLocked ? "Can be replaced, but not removed." : "Optional. A link to an image hosted online."}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
