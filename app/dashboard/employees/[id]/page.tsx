import type { Metadata } from "next";
import EmployeeDetail from "@/features/employees/components/EmployeeDetail";

export const metadata: Metadata = { title: "Employee | Nida's Salon POS" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EmployeeDetail id={id} />;
}
