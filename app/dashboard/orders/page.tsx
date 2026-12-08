import type { Metadata } from "next";
import OrdersPage from "@/features/orders/components/OrdersPage";

export const metadata: Metadata = { title: "Orders | Nida's Salon POS" };

export default function Page() {
  return <OrdersPage />;
}
