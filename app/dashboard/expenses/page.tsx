import type { Metadata } from "next";
import ExpensesPage from "@/features/expenses/components/ExpensesPage";

export const metadata: Metadata = { title: "Expenses | Nida's Salon POS" };

export default function Page() {
  return <ExpensesPage />;
}
