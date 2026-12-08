"use client";

import { usePdfReceipt } from "@/lib/hooks/usePdfReceipt";
import { bookingsService } from "./bookingsService";

/** Booking receipt (GET /api/bookings/:id/receipt). */
export const useBookingReceipt = () => usePdfReceipt(bookingsService.receipt);
