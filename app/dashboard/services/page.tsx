import type { Metadata } from "next";
import ServicesPage from "@/features/services/components/ServicesPage";

export const metadata: Metadata = { title: "Services | Nida's Salon POS" };

export default function Page() {
  return <ServicesPage />;
}
