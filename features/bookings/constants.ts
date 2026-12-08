import type { BadgeTone } from "@/components/ui/Badge";
import type { Booking, BookingStatus } from "./types";

export const BOOKINGS_PATH = "/dashboard/bookings";
export const NEW_BOOKING_PATH = "/dashboard/bookings/new";
export const bookingPath = (id: string) => `${BOOKINGS_PATH}/${encodeURIComponent(id)}`;
export const newBookingForCustomerPath = (phone: string) => `${NEW_BOOKING_PATH}?phone=${encodeURIComponent(phone)}`;

export const BOOKING_STATUSES: { value: BookingStatus; label: string; tone: BadgeTone }[] = [
  { value: "scheduled", label: "Scheduled", tone: "info" },
  { value: "completed", label: "Completed", tone: "success" },
  { value: "cancelled", label: "Cancelled", tone: "neutral" },
];

export const bookingStatusMeta = (status: BookingStatus) =>
  BOOKING_STATUSES.find((s) => s.value === status) ?? BOOKING_STATUSES[0];

/** Scheduled but the appointment time has passed. */
export const isOverdue = (booking: Pick<Booking, "status" | "service_date_time">, now = Date.now()) =>
  booking.status === "scheduled" && new Date(booking.service_date_time).getTime() < now;

/** "Sat 21 Mar, 13:00": appointments read better with the weekday. */
export const formatAppointment = (value: string) =>
  new Date(value).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
