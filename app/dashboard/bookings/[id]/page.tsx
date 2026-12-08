import type { Metadata } from "next";
import BookingDetail from "@/features/bookings/components/BookingDetail";

export const metadata: Metadata = { title: "Booking | Nida's Salon POS" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BookingDetail id={id} />;
}
