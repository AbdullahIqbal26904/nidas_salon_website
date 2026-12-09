import type { Metadata } from "next";
import DealDetail from "@/features/deals/components/DealDetail";

export const metadata: Metadata = { title: "Deal | Nida's Salon POS" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DealDetail id={id} />;
}
