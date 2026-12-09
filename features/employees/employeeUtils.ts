import type { BadgeTone } from "@/components/ui/Badge";
import { fieldError } from "@/lib/api/errors";
import { parseDay, toDayString } from "@/lib/utils/dates";
import { normalizePhone } from "@/lib/utils/phone";
import type { ApiError } from "@/types/api";
import type { Attendance, CreateEmployeeBody, Employee, EmployeeRole, UpdateEmployeeBody } from "./types";

export const EMPLOYEES_PATH = "/dashboard/employees";
export const ATTENDANCE_PATH = "/dashboard/attendance";
export const employeePath = (id: string) => `${EMPLOYEES_PATH}/${encodeURIComponent(id)}`;

export const ROLES: { value: EmployeeRole; label: string; tone: BadgeTone }[] = [
  { value: "stylist", label: "Stylist", tone: "info" },
  { value: "therapist", label: "Therapist", tone: "success" },
  { value: "receptionist", label: "Receptionist", tone: "neutral" },
  { value: "manager", label: "Manager", tone: "warning" },
  { value: "owner", label: "Owner", tone: "danger" },
];
export const roleMeta = (role: EmployeeRole) => ROLES.find((r) => r.value === role) ?? ROLES[0];

// ---- Formats ---------------------------------------------------------------

export const PHONE_MIN = 10;
export const PHONE_MAX = 20;

/** CNIC digits only (the API wants exactly 13 characters, no dashes). */
export const cnicDigits = (value: string) => value.replace(/\D/g, "").slice(0, 13);

/** "1234567890123" → "12345-6789012-3" (also formats partial input while typing). */
export function formatCnic(value: string): string {
  const d = cnicDigits(value);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

/** Salary arrives as a decimal string. */
export const salaryNumber = (salary: string | number) => Number(salary);

/** ISO at UTC midnight → its date part ("YYYY-MM-DD"), which is the real calendar date. */
export const isoDatePart = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");

/** Display a date-only value without timezone shifting. */
export function formatDay(day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  const d = parseDay(day);
  return d ? d.toLocaleDateString("en-GB", opts) : "—";
}

export function yearsSince(day: string, now = new Date()): number | null {
  const d = parseDay(day);
  if (!d) return null;
  let years = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) years--;
  return years;
}

// ---- Attendance times ------------------------------------------------------

/** Today's local work day, "YYYY-MM-DD" (never via toISOString: PKT midnight is yesterday in UTC). */
export const todayLocal = (now = new Date()) => toDayString(now);

/** "HH:mm" in local time for an ISO instant (value for <input type="time">). */
export function toTimeInput(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Local day + local "HH:mm" → UTC ISO ending in Z (the only format the API accepts). */
export function localDayTimeToIso(day: string, time: string): string | null {
  const d = parseDay(day);
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !m) return null;
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.toISOString();
}

export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Minutes worked; open records count up to `now`. */
export function minutesWorked(a: Pick<Attendance, "timeIn" | "timeOut">, now = Date.now()): number {
  const end = a.timeOut ? new Date(a.timeOut).getTime() : now;
  return Math.max(0, Math.round((end - new Date(a.timeIn).getTime()) / 60_000));
}

export const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

/** Newest work day first (the API order isn't guaranteed on the detail endpoint). */
export const sortAttendance = (rows: Attendance[]) =>
  [...rows].sort((a, b) => isoDatePart(b.date).localeCompare(isoDatePart(a.date)) || b.timeIn.localeCompare(a.timeIn));

export const recordForDay = (rows: Attendance[] | undefined, day: string) => rows?.find((a) => isoDatePart(a.date) === day);

// ---- Employee form ---------------------------------------------------------

export interface EmployeeFormValues {
  name: string;
  phone: string;
  cnic: string;
  dateOfBirth: string;
  hireDate: string;
  role: EmployeeRole | "";
  salary: string;
  address: string;
  isActive: boolean;
}

export type EmployeeFieldErrors = Partial<Record<Exclude<keyof EmployeeFormValues, "isActive">, string>>;

export function validateEmployee(v: EmployeeFormValues, today = todayLocal()): EmployeeFieldErrors {
  const e: EmployeeFieldErrors = {};
  const name = v.name.trim();
  if (name.length < 2) e.name = "Name must have at least 2 characters.";
  else if (name.length > 100) e.name = "Name can have at most 100 characters.";
  const phone = normalizePhone(v.phone);
  if (phone.length < PHONE_MIN || phone.length > PHONE_MAX) e.phone = `Enter a phone number with ${PHONE_MIN}–${PHONE_MAX} digits.`;
  if (cnicDigits(v.cnic).length !== 13) e.cnic = "CNIC must have exactly 13 digits.";
  if (!parseDay(v.dateOfBirth)) e.dateOfBirth = "Pick the date of birth.";
  else if (v.dateOfBirth > today) e.dateOfBirth = "Date of birth can't be in the future.";
  if (v.hireDate && !parseDay(v.hireDate)) e.hireDate = "Pick a valid date.";
  if (!v.role) e.role = "Pick a role.";
  const salary = Number(v.salary);
  if (v.salary.trim() === "" || !Number.isFinite(salary) || salary <= 0) e.salary = "Enter a salary above 0.";
  return e;
}

const salaryValue = (raw: string) => Math.round(Number(raw) * 100) / 100;

/** Create body: dates as "YYYY-MM-DD", salary as a number, empty optional fields omitted (never null). */
export function buildCreateEmployee(v: EmployeeFormValues): CreateEmployeeBody {
  return {
    name: v.name.trim(),
    phone: normalizePhone(v.phone),
    cnic: cnicDigits(v.cnic),
    dateOfBirth: v.dateOfBirth,
    role: v.role as EmployeeRole,
    salary: salaryValue(v.salary),
    ...(v.address.trim() && { address: v.address.trim() }),
    ...(v.hireDate && { hireDate: v.hireDate }),
    isActive: v.isActive,
  };
}

/** Only changed fields. A cleared date is left unchanged (sending null would store 1970-01-01). */
export function buildEmployeeChanges(emp: Employee, v: EmployeeFormValues): UpdateEmployeeBody {
  const c: UpdateEmployeeBody = {};
  if (v.name.trim() !== emp.name) c.name = v.name.trim();
  if (normalizePhone(v.phone) !== emp.phone) c.phone = normalizePhone(v.phone);
  if (cnicDigits(v.cnic) !== emp.cnic) c.cnic = cnicDigits(v.cnic);
  if (v.dateOfBirth && v.dateOfBirth !== isoDatePart(emp.dateOfBirth)) c.dateOfBirth = v.dateOfBirth;
  if (v.hireDate && v.hireDate !== isoDatePart(emp.hireDate)) c.hireDate = v.hireDate;
  if (v.role && v.role !== emp.role) c.role = v.role;
  if (salaryValue(v.salary) !== salaryNumber(emp.salary)) c.salary = salaryValue(v.salary);
  if (v.address.trim() !== (emp.address ?? "")) c.address = v.address.trim();
  if (v.isActive !== emp.isActive) c.isActive = v.isActive;
  return c;
}

/** API errors → form fields (prefixes are already stripped by toApiError; duplicates are 400s). */
export function mapEmployeeErrors(error: ApiError | null): EmployeeFieldErrors & { general: string | null } {
  if (!error) return { general: null };
  const out: EmployeeFieldErrors & { general: string | null } = {
    name: fieldError(error, "name"),
    phone: fieldError(error, "phone"),
    cnic: fieldError(error, "cnic"),
    dateOfBirth: fieldError(error, "dateOfBirth"),
    hireDate: fieldError(error, "hireDate"),
    role: fieldError(error, "role"),
    salary: fieldError(error, "salary"),
    address: fieldError(error, "address"),
    general: null,
  };
  if (/phone (already exists|number is already in use)/i.test(error.message)) out.phone = "Another employee already has this phone number.";
  else if (/CNIC (already exists|is already in use)/i.test(error.message)) out.cnic = "Another employee already has this CNIC.";
  else if (error.message !== "Validation failed" || !Object.values(out).some(Boolean)) out.general = error.message;
  return out;
}

export const isDuplicateAttendance = (error: ApiError | null | undefined) =>
  !!error && /attendance for this date already exists/i.test(error.message);
