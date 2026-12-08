import type { Metadata } from "next";
import OrderDetail from "@/features/orders/components/OrderDetail";

export const metadata: Metadata = { title: "Order | Nida's Salon POS" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetail id={id} />;
}
