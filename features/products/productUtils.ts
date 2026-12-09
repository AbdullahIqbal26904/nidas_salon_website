import type { BadgeTone } from "@/components/ui/Badge";
import { fieldError } from "@/lib/api/errors";
import type { ApiError } from "@/types/api";
import type { CreateMovementBody, CreateProductBody, MovementType, Product, ProductType, UpdateProductBody } from "./types";

export const PRODUCTS_PATH = "/dashboard/products";
export const productPath = (id: string) => `${PRODUCTS_PATH}/${encodeURIComponent(id)}`;

export const PRICE_MAX = 99_999_999.99;
export const NAME_MAX = 150;
export const SKU_MAX = 64;
export const REFERENCE_MAX = 100;
export const REASON_MAX = 500;
export const BRAND_NAME_MAX = 100;
export const CONTACT_MAX = 100;

export const PRODUCT_TYPES: { value: ProductType; label: string; hint: string; tone: BadgeTone }[] = [
  { value: "retail", label: "Retail", hint: "Sold at the POS", tone: "info" },
  { value: "consumable", label: "Consumable", hint: "Used in services", tone: "warning" },
  { value: "equipment", label: "Equipment", hint: "An asset", tone: "neutral" },
];
export const productTypeLabel = (t: ProductType) => PRODUCT_TYPES.find((p) => p.value === t)?.label ?? t;

export const MOVEMENT_TYPES: { value: MovementType; label: string; tone: BadgeTone }[] = [
  { value: "in", label: "Restock", tone: "success" },
  { value: "out", label: "Stock out", tone: "info" },
  { value: "adjustment", label: "Adjustment", tone: "warning" },
];
export const movementLabel = (t: MovementType, productType?: ProductType) =>
  t === "out" ? (productType === "retail" ? "Counter sale" : "Used up") : (MOVEMENT_TYPES.find((m) => m.value === t)?.label ?? t);

/** Toasts the handoff asks for on the delete 409s. */
export const PRODUCT_IN_USE_MESSAGE = "This product has stock history or sales and can't be deleted.";
export const BRAND_IN_USE_MESSAGE = "Move or delete this brand's products first.";

export const isLowStock = (p: Pick<Product, "reorder_level" | "current_stock">) =>
  p.reorder_level > 0 && p.current_stock <= p.reorder_level;

const qtyFormat = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 3 });
/** "12", "2.5", "0.125" (up to 3 decimals, no trailing zeros). */
export const formatQty = (n: number) => qtyFormat.format(n);
export const formatSignedQty = (n: number) => (n > 0 ? `+${formatQty(n)}` : n < 0 ? `−${formatQty(-n)}` : "0");

/** Adds without float drift (stock has up to 3 decimals). */
export const addQty = (a: number, b: number) => Math.round((a + b) * 1000) / 1000;

// ---- Number parsing ----------------------------------------------------------

type Parsed = { value: number | null; error?: string };

/** Money: ≥ 0 (or > 0 with `positive`), ≤ 99,999,999.99, 2 decimals. */
export function parseMoney(text: string, { required = true, positive = false } = {}): Parsed {
  const clean = text.replace(/,/g, "").trim();
  if (!clean) return required ? { value: null, error: "Enter an amount." } : { value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return { value: null, error: /^\d+\.\d{3,}$/.test(clean) ? "Use at most 2 decimal places." : "Enter a valid amount." };
  }
  const value = Number(clean);
  if (positive && value <= 0) return { value: null, error: "Must be greater than 0." };
  if (value > PRICE_MAX) return { value: null, error: "Must be at most 99,999,999.99." };
  return { value };
}

/** Quantity: ≥ 0 (or > 0 with `positive`), up to 3 decimals. */
export function parseQty(text: string, { required = true, positive = false } = {}): Parsed {
  const clean = text.replace(/,/g, "").trim();
  if (!clean) return required ? { value: null, error: "Enter a quantity." } : { value: null };
  if (!/^\d+(\.\d{1,3})?$/.test(clean)) {
    return { value: null, error: /^\d+\.\d{4,}$/.test(clean) ? "Use at most 3 decimal places." : "Enter a valid quantity." };
  }
  const value = Number(clean);
  if (positive && value <= 0) return { value: null, error: "Must be greater than 0." };
  return { value };
}

// ---- Product form ------------------------------------------------------------

export interface ProductFormValues {
  brandId: string;
  name: string;
  sku: string;
  productType: ProductType | "";
  description: string;
  costPrice: string;
  reorderLevel: string;
  /** Create only. */
  openingStock: string;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export const emptyProductForm = (brandId = ""): ProductFormValues => ({
  brandId,
  name: "",
  sku: "",
  productType: "",
  description: "",
  costPrice: "",
  reorderLevel: "0",
  openingStock: "0",
});

export const productToForm = (p: Product): ProductFormValues => ({
  brandId: p.brand_id,
  name: p.name,
  sku: p.sku,
  productType: p.product_type,
  description: p.description ?? "",
  costPrice: String(p.cost_price),
  reorderLevel: String(p.reorder_level),
  openingStock: String(p.current_stock),
});

export function validateProduct(v: ProductFormValues, isEdit: boolean): ProductFormErrors {
  const e: ProductFormErrors = {};
  if (!v.brandId) e.brandId = "Choose a brand.";
  if (!v.name.trim()) e.name = "Enter a name.";
  else if (v.name.trim().length > NAME_MAX) e.name = `At most ${NAME_MAX} characters.`;
  if (!v.sku.trim()) e.sku = "Enter a SKU.";
  else if (v.sku.trim().length > SKU_MAX) e.sku = `At most ${SKU_MAX} characters.`;
  if (!v.productType) e.productType = "Choose a type.";
  const cost = parseMoney(v.costPrice);
  if (cost.error) e.costPrice = cost.error;
  const reorder = parseQty(v.reorderLevel, { required: false });
  if (reorder.error) e.reorderLevel = reorder.error;
  if (!isEdit) {
    const opening = parseQty(v.openingStock, { required: false });
    if (opening.error) e.openingStock = opening.error;
  }
  return e;
}

/** Name and SKU are sent as typed apart from outer spaces (the server stores them exactly). */
export function buildCreateProduct(v: ProductFormValues): CreateProductBody {
  const description = v.description.trim();
  return {
    brand_id: v.brandId,
    name: v.name.trim(),
    sku: v.sku.trim(),
    product_type: v.productType as ProductType,
    cost_price: parseMoney(v.costPrice).value!,
    ...(description && { description }),
    current_stock: parseQty(v.openingStock, { required: false }).value ?? 0,
    reorder_level: parseQty(v.reorderLevel, { required: false }).value ?? 0,
  };
}

/** Only changed fields. Stock is never edited here (use a stock movement). "" clears the description. */
export function buildProductChanges(p: Product, v: ProductFormValues): UpdateProductBody {
  const c: UpdateProductBody = {};
  if (v.brandId !== p.brand_id) c.brand_id = v.brandId;
  if (v.name.trim() !== p.name) c.name = v.name.trim();
  if (v.sku.trim() !== p.sku) c.sku = v.sku.trim();
  if (v.productType && v.productType !== p.product_type) c.product_type = v.productType;
  const description = v.description.trim();
  if (description !== (p.description ?? "")) c.description = description;
  const cost = parseMoney(v.costPrice).value;
  if (cost !== null && Math.round(cost * 100) !== Math.round(p.cost_price * 100)) c.cost_price = cost;
  const reorder = parseQty(v.reorderLevel, { required: false }).value ?? 0;
  if (Math.round(reorder * 1000) !== Math.round(p.reorder_level * 1000)) c.reorder_level = reorder;
  return c;
}

const PRODUCT_FIELDS: Record<string, keyof ProductFormErrors> = {
  brand_id: "brandId",
  name: "name",
  sku: "sku",
  product_type: "productType",
  description: "description",
  cost_price: "costPrice",
  reorder_level: "reorderLevel",
  current_stock: "openingStock",
};

export function mapProductErrors(error: ApiError | null): { fields: ProductFormErrors; general: string | null } {
  if (!error) return { fields: {}, general: null };
  const m = error.message;
  if (/sku already exists/i.test(m)) return { fields: { sku: "Another product already uses this SKU." }, general: null };
  if (/name already exists for this brand/i.test(m) && !/sku or name/i.test(m)) {
    return { fields: { name: "This brand already has a product with this name." }, general: null };
  }
  if (/brand not found/i.test(m)) return { fields: { brandId: "This brand was just deleted. Choose another one." }, general: null };
  const fields: ProductFormErrors = {};
  for (const [api, field] of Object.entries(PRODUCT_FIELDS)) {
    const msg = fieldError(error, api);
    if (msg) fields[field] = msg;
  }
  const hasFields = Object.keys(fields).length > 0;
  return { fields, general: hasFields && m === "Validation failed" ? null : m };
}

// ---- Stock movement form -----------------------------------------------------

export interface MovementFormValues {
  type: MovementType;
  quantity: string;
  /** Adjustment direction. */
  direction: "add" | "remove";
  price: string;
  reason: string;
  reference: string;
}

export type MovementFormErrors = Partial<Record<"quantity" | "price" | "reason" | "reference", string>>;

export const emptyMovementForm = (product: Product, type: MovementType = "in"): MovementFormValues => ({
  type,
  quantity: "",
  direction: "remove",
  // Prefilled with what the POS charges now.
  price: product.pos_unit_price !== null ? String(product.pos_unit_price) : "",
  reason: "",
  reference: "",
});

/** Signed change to stock this form would make, or null when the quantity isn't valid yet. */
export function movementDelta(v: MovementFormValues): number | null {
  const q = parseQty(v.quantity, { positive: true }).value;
  if (q === null) return null;
  if (v.type === "in") return q;
  if (v.type === "out") return -q;
  return v.direction === "add" ? q : -q;
}

export function validateMovement(v: MovementFormValues, product: Product): MovementFormErrors {
  const e: MovementFormErrors = {};
  const q = parseQty(v.quantity, { positive: true });
  if (q.error) e.quantity = q.error;
  const delta = movementDelta(v);
  if (delta !== null && addQty(product.current_stock, delta) < 0) {
    e.quantity = `Only ${formatQty(product.current_stock)} in stock.`;
  }
  if (v.type === "out" && product.product_type === "retail") {
    const price = parseMoney(v.price);
    if (price.error) e.price = price.error;
    // A 0 price would make the POS sell it for free; damage and giveaways are adjustments.
    else if (price.value === 0) e.price = "Enter a price above 0. For damaged or free items, use Correction instead.";
  }
  if (v.type === "adjustment" && !v.reason.trim()) e.reason = "Say why the stock is being corrected.";
  if (v.reference.trim().length > REFERENCE_MAX) e.reference = `At most ${REFERENCE_MAX} characters.`;
  return e;
}

export function buildMovement(v: MovementFormValues, product: Product): CreateMovementBody {
  const reason = v.reason.trim();
  const reference = v.reference.trim();
  const extra = { ...(reason && { reason }), ...(reference && { reference }) };
  const q = parseQty(v.quantity, { positive: true }).value!;
  if (v.type === "in") return { movement_type: "in", quantity: q, ...extra };
  if (v.type === "out") {
    return {
      movement_type: "out",
      quantity: q,
      ...(product.product_type === "retail" && { unit_selling_price: parseMoney(v.price).value! }),
      ...extra,
    };
  }
  return { movement_type: "adjustment", quantity_delta: v.direction === "add" ? q : -q, ...extra };
}

export function mapMovementErrors(error: ApiError | null): { fields: MovementFormErrors; general: string | null } {
  if (!error) return { fields: {}, general: null };
  if (/stock cannot become negative/i.test(error.message)) return { fields: { quantity: "Not enough stock for this." }, general: null };
  if (/unit_selling_price is required/i.test(error.message)) return { fields: { price: "Enter the selling price." }, general: null };
  const fields: MovementFormErrors = {};
  const map: Record<string, keyof MovementFormErrors> = {
    quantity: "quantity",
    quantity_delta: "quantity",
    unit_selling_price: "price",
    reason: "reason",
    reference: "reference",
  };
  for (const [api, field] of Object.entries(map)) {
    const msg = fieldError(error, api);
    if (msg && !fields[field]) fields[field] = msg;
  }
  const hasFields = Object.keys(fields).length > 0;
  return { fields, general: hasFields && error.message === "Validation failed" ? null : error.message };
}

// ---- Brands --------------------------------------------------------------------

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function mapBrandErrors(error: ApiError | null): { name?: string; contact?: string; general: string | null } {
  if (!error) return { general: null };
  if (/brand name already exists/i.test(error.message)) return { name: "A brand with this name already exists.", general: null };
  const name = fieldError(error, "name");
  const contact = fieldError(error, "contact_person");
  return { name, contact, general: (name || contact) && error.message === "Validation failed" ? null : error.message };
}

export const isProductInUse = (e: ApiError | null | undefined) => e?.status === 409 && /related records exist/i.test(e.message);
export const isBrandInUse = (e: ApiError | null | undefined) => e?.status === 409 && /products are linked/i.test(e.message);
export const isProductGone = (e: ApiError | null | undefined) => e?.status === 404 && /product not found/i.test(e.message);
export const isBrandGone = (e: ApiError | null | undefined) => e?.status === 404 && /brand not found/i.test(e.message);
