/**
 * Employees & attendance. This module uses camelCase fields and a
 * `{ status, data: { employee | employees | attendance } }` envelope, so its
 * types are NOT shared with the snake_case modules.
 */

export type EmployeeRole = "stylist" | "therapist" | "receptionist" | "manager" | "owner";

export interface Employee {
  id: string;
  /** Title Case, 2–100. */
  name: string;
  phone: string;
  /** 13 digits. */
  cnic: string;
  /** ISO at UTC midnight; the date part is the real date. */
  dateOfBirth: string;
  address: string | null;
  role: EmployeeRole;
  /** Decimal STRING, e.g. "60000". Sent back as a number. */
  salary: string;
  hireDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Attendance {
  id: string;
  employeeId: string;
  /** ISO at UTC midnight = the local work day; use the date part. */
  date: string;
  /** UTC instant. */
  timeIn: string;
  /** null = still clocked in. Can't be cleared once set. */
  timeOut: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EmployeeWithAttendance = Employee & { attendance: Attendance[] };

export interface CreateEmployeeBody {
  name: string;
  phone: string;
  cnic: string;
  /** "YYYY-MM-DD". Never null. */
  dateOfBirth: string;
  role: EmployeeRole;
  /** A JSON number. */
  salary: number;
  address?: string;
  hireDate?: string;
  isActive?: boolean;
}

/** Changed fields only (an empty PUT is a silent no-op). address "" clears it. */
export type UpdateEmployeeBody = Partial<CreateEmployeeBody>;

export interface CreateAttendanceBody {
  /** Local work day, "YYYY-MM-DD". */
  date: string;
  /** UTC ISO ending in Z. */
  timeIn: string;
  timeOut?: string;
}

export interface UpdateAttendanceBody {
  timeIn?: string;
  timeOut?: string;
}
