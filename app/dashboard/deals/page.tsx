import type { Metadata } from "next";
import DealsPage from "@/features/deals/components/DealsPage";

export const metadata: Metadata = { title: "Deals | Nida's Salon POS" };

export default function Page() {
  return <DealsPage />;
}
