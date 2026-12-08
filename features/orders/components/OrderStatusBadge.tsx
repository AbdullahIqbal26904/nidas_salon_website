import Badge from "@/components/ui/Badge";
import { statusMeta } from "../constants";
import type { OrderStatus } from "../types";

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = statusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
