import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Dashboard | Nida's Salon POS" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Today's overview of the salon." />
      <Card>
        <EmptyState
          title="Modules are on their way"
          description="Bookings, orders and deals appear here as each one is connected to the backend."
        />
      </Card>
    </>
  );
}
