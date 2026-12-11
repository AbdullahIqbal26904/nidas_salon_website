import type { Metadata } from "next";
import DashboardPage from "@/features/dashboard/components/DashboardPage";

export const metadata: Metadata = { title: "Dashboard | Nida's Salon POS" };

export default function Page() {
  return <DashboardPage />;
}
