import Badge from "@/components/ui/Badge";
import { dealStatus, dealStatusMeta } from "../dealUtils";
import type { Deal } from "../types";

export default function DealStatusBadge({ deal, now }: { deal: Pick<Deal, "is_active" | "start_date" | "end_date">; now?: number }) {
  const meta = dealStatusMeta(dealStatus(deal, now));
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
