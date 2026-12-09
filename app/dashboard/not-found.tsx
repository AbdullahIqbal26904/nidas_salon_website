import Link from "next/link";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";

export default function DashboardNotFound() {
  return (
    <Card>
      <EmptyState
        title="Page not found"
        description="This page doesn't exist or you don't have access to it."
        action={
          <Link href="/dashboard" className="text-sm font-medium text-stone-900 underline underline-offset-4">
            Back to dashboard
          </Link>
        }
      />
    </Card>
  );
}
