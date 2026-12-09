import type { Metadata } from "next";
import EmployeesPage from "@/features/employees/components/EmployeesPage";

export const metadata: Metadata = { title: "Employees | Nida's Salon POS" };

export default function Page() {
  return <EmployeesPage />;
}
