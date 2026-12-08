"use client";

import { usePdfReceipt } from "@/lib/hooks/usePdfReceipt";
import { ordersService } from "./ordersService";

/** Order receipt (GET /api/receipts/:orderId). */
export const useReceipt = () => usePdfReceipt(ordersService.receipt);
