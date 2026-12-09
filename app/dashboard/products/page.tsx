import type { Metadata } from "next";
import ProductsPage from "@/features/products/components/ProductsPage";

export const metadata: Metadata = { title: "Products | Nida's Salon POS" };

export default function Page() {
  return <ProductsPage />;
}
