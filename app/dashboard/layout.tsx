import { cookies } from "next/headers";
import DashboardShell from "@/components/layout/DashboardShell";
import { SIDEBAR_COOKIE } from "@/components/layout/navigation";
import AuthGate from "@/features/auth/components/AuthGate";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Read the sidebar preference on the server so the first paint has the right width.
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";
  return (
    <AuthGate>
      <DashboardShell initialCollapsed={collapsed}>{children}</DashboardShell>
    </AuthGate>
  );
}
