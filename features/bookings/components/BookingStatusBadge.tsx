import Badge from "@/components/ui/Badge";
import { bookingStatusMeta, isOverdue } from "../constants";
import type { Booking } from "../types";

/** Status badge; a scheduled booking whose time has passed shows as Overdue. */
export default function BookingStatusBadge({
  booking,
  now,
}: {
  booking: Pick<Booking, "status" | "service_date_time">;
  now?: number;
}) {
  if (isOverdue(booking, now)) return <Badge tone="danger">Overdue</Badge>;
  const meta = bookingStatusMeta(booking.status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
