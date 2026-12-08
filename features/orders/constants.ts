import type { BadgeTone } from "@/components/ui/Badge";
import type { ItemType, OrderStatus, PaymentMethod } from "./types";

export const ORDERS_PATH = "/dashboard/orders";
export const NEW_ORDER_PATH = "/dashboard/orders/new";
export const orderPath = (id: string) => `${ORDERS_PATH}/${encodeURIComponent(id)}`;
export const newOrderForCustomerPath = (phone: string) => `${NEW_ORDER_PATH}?phone=${encodeURIComponent(phone)}`;

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "jazzcash", label: "JazzCash" },
];

export const paymentLabel = (method: PaymentMethod) => PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;

export const ORDER_STATUSES: { value: OrderStatus; label: string; tone: BadgeTone }[] = [
  { value: "completed", label: "Completed", tone: "success" },
  { value: "pending", label: "Pending", tone: "warning" },
  { value: "cancelled", label: "Cancelled", tone: "neutral" },
];

export const statusMeta = (status: OrderStatus) => ORDER_STATUSES.find((s) => s.value === status) ?? ORDER_STATUSES[0];

export const ITEM_TYPE_LABELS: Record<ItemType, string> = { service: "Service", deal: "Deal", product: "Product" };

export const itemCount = (items: { quantity: number }[]) => items.reduce((sum, line) => sum + line.quantity, 0);
