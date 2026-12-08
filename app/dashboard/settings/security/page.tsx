import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import MfaSettings from "@/features/mfa/components/MfaSettings";

export const metadata: Metadata = { title: "Security | Nida's Salon POS" };

export default function SecurityPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Security" description="Manage how you sign in to the point of sale." />
      <MfaSettings />
    </div>
  );
}
