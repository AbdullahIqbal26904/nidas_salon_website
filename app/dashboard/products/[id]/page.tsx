import type { Metadata } from "next";
import ProductDetail from "@/features/products/components/ProductDetail";

export const metadata: Metadata = { title: "Product | Nida's Salon POS" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductDetail id={id} />;
}
