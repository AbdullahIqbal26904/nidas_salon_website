import { api } from "@/lib/api/client";
import type {
  Attendance,
  CreateAttendanceBody,
  CreateEmployeeBody,
  Employee,
  EmployeeWithAttendance,
  UpdateAttendanceBody,
  UpdateEmployeeBody,
} from "./types";

const BASE = "/api/employees";
const byId = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** This module's envelope: { status: "success", data: { <key>: value } }. */
type Envelope<K extends string, T> = { status: "success"; data: Record<K, T> };

export const employeesService = {
  /** All employees (active and inactive), unordered, no pagination. */
  async list() {
    const { data } = await api.get<Envelope<"employees", Employee[]>>(BASE);
    return data.data.employees;
  },

  async get(id: string) {
    const { data } = await api.get<Envelope<"employee", EmployeeWithAttendance>>(byId(id));
    return data.data.employee;
  },

  async create(body: CreateEmployeeBody) {
    const { data } = await api.post<Envelope<"employee", Employee>>(BASE, body);
    return data.data.employee;
  },

  async update(id: string, body: UpdateEmployeeBody) {
    const { data } = await api.put<Envelope<"employee", Employee>>(byId(id), body);
    return data.data.employee;
  },

  /** 204. Permanently deletes the employee AND all their attendance. */
  async remove(id: string) {
    await api.delete(byId(id));
    return id;
  },

  /** Newest first. An unknown employee returns [] (not 404). */
  async attendance(employeeId: string) {
    const { data } = await api.get<Envelope<"attendance", Attendance[]>>(`${byId(employeeId)}/attendance`);
    return data.data.attendance;
  },

  async addAttendance(employeeId: string, body: CreateAttendanceBody) {
    const { data } = await api.post<Envelope<"attendance", Attendance>>(`${byId(employeeId)}/attendance`, body);
    return data.data.attendance;
  },

  async updateAttendance(employeeId: string, attendanceId: string, body: UpdateAttendanceBody) {
    const { data } = await api.put<Envelope<"attendance", Attendance>>(
      `${byId(employeeId)}/attendance/${encodeURIComponent(attendanceId)}`,
      body,
    );
    return data.data.attendance;
  },
};
