import type { Metadata } from "next";
import BookingsPage from "@/features/bookings/components/BookingsPage";

export const metadata: Metadata = { title: "Bookings | Nida's Salon POS" };

export default function Page() {
  return <BookingsPage />;
}
