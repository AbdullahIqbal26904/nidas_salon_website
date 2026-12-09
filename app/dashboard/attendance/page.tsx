import type { Metadata } from "next";
import AttendanceBoard from "@/features/employees/components/AttendanceBoard";

export const metadata: Metadata = { title: "Attendance | Nida's Salon POS" };

export default function Page() {
  return <AttendanceBoard />;
}
