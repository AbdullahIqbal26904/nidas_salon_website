import type { Metadata } from "next";
import CustomersPage from "@/features/customers/components/CustomersPage";

export const metadata: Metadata = { title: "Customers | Nida's Salon POS" };

export default function Page() {
  return <CustomersPage />;
}
