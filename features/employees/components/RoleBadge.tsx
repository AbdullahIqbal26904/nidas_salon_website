import Badge from "@/components/ui/Badge";
import { roleMeta } from "../employeeUtils";
import type { EmployeeRole } from "../types";

export default function RoleBadge({ role }: { role: EmployeeRole }) {
  const meta = roleMeta(role);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
