import type { Metadata } from "next";
import PosPage from "@/features/orders/components/pos/PosPage";

export const metadata: Metadata = { title: "New order | Nida's Salon POS" };

export default async function Page({ searchParams }: { searchParams: Promise<{ phone?: string | string[] }> }) {
  const { phone } = await searchParams;
  return <PosPage initialPhone={(Array.isArray(phone) ? phone[0] : phone) || undefined} />;
}
