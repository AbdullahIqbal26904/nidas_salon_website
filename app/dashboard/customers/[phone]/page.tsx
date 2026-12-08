import type { Metadata } from "next";
import CustomerDetail from "@/features/customers/components/CustomerDetail";

export const metadata: Metadata = { title: "Customer | Nida's Salon POS" };

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function Page({ params }: { params: Promise<{ phone: string }> }) {
  const { phone } = await params;
  // Use the phone exactly as stored (not normalized), so older un-normalized records stay reachable.
  return <CustomerDetail phone={safeDecode(phone)} />;
}
