import type { Metadata } from "next";
import NewBookingPage from "@/features/bookings/components/new/NewBookingPage";

export const metadata: Metadata = { title: "New booking | Nida's Salon POS" };

export default async function Page({ searchParams }: { searchParams: Promise<{ phone?: string | string[] }> }) {
  const { phone } = await searchParams;
  return <NewBookingPage initialPhone={(Array.isArray(phone) ? phone[0] : phone) || undefined} />;
}
