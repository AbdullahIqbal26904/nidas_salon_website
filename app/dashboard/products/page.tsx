import type { Metadata } from "next";
import ProductsPage from "@/features/products/components/ProductsPage";

export const metadata: Metadata = { title: "Products | Nida's Salon POS" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <ProductsPage initialLowStock={view === "low-stock"} />;
}
