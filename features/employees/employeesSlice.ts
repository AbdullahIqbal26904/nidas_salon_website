import { createSlice, isFulfilled, isPending, isRejected, type PayloadAction } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { employeesService } from "./employeesService";
import type { Attendance, CreateAttendanceBody, CreateEmployeeBody, Employee, EmployeeRole, UpdateAttendanceBody, UpdateEmployeeBody } from "./types";

export const EMPLOYEES_PAGE_SIZE = 20;

export interface EmployeeFilters {
  search: string;
  role: EmployeeRole | "all";
  tab: "active" | "inactive";
  sort: "name" | "hireDate";
  page: number;
}

interface Loadable<T> {
  data: T;
  status: RequestStatus;
  error: ApiError | null;
}

interface EmployeesState {
  /** All employees; the API has no pagination/filters, so everything happens client-side. */
  list: Loadable<Employee[]>;
  byId: Record<string, Loadable<Employee | null>>;
  attendance: Record<string, Loadable<Attendance[]>>;
  filters: EmployeeFilters;
  /** Employee ids with a row/clock request in flight (buttons disabled, thunks refuse to double-run). */
  busyIds: string[];
}

const initialState: EmployeesState = {
  list: { data: [], status: "idle", error: null },
  byId: {},
  attendance: {},
  filters: { search: "", role: "all", tab: "active", sort: "name", page: 1 },
  busyIds: [],
};

const wrap = <A, R>(type: string, run: (arg: A) => Promise<R>, guardId?: (arg: A) => string) =>
  createAppThunk(
    type,
    async (arg: A, { rejectWithValue }) => {
      try {
        return await run(arg);
      } catch (e) {
        return rejectWithValue(toApiError(e));
      }
    },
    guardId ? { condition: (arg, { getState }) => !getState().employees.busyIds.includes(guardId(arg)) } : undefined,
  );

// ---- Thunks ----------------------------------------------------------------

export const fetchEmployees = wrap<void, Employee[]>("employees/fetchAll", () => employeesService.list());
/** Detail embeds attendance: fills both caches. */
export const fetchEmployee = wrap("employees/fetchOne", (id: string) => employeesService.get(id));
export const fetchAttendance = wrap("employees/fetchAttendance", (employeeId: string) => employeesService.attendance(employeeId));

export const createEmployee = wrap("employees/create", (body: CreateEmployeeBody) => employeesService.create(body));
export const updateEmployee = wrap(
  "employees/update",
  ({ id, changes }: { id: string; changes: UpdateEmployeeBody }) => employeesService.update(id, changes),
  (a) => a.id,
);
/** Preferred over delete for people who leave. */
export const setEmployeeActive = wrap(
  "employees/setActive",
  ({ id, isActive }: { id: string; isActive: boolean }) => employeesService.update(id, { isActive }),
  (a) => a.id,
);
/** Permanent: also deletes all attendance. */
export const deleteEmployee = wrap("employees/delete", (id: string) => employeesService.remove(id), (id) => id);

export const addAttendance = wrap(
  "employees/addAttendance",
  ({ employeeId, body }: { employeeId: string; body: CreateAttendanceBody }) => employeesService.addAttendance(employeeId, body),
  (a) => a.employeeId,
);
export const updateAttendance = wrap(
  "employees/updateAttendance",
  ({ employeeId, attendanceId, changes }: { employeeId: string; attendanceId: string; changes: UpdateAttendanceBody }) =>
    employeesService.updateAttendance(employeeId, attendanceId, changes),
  (a) => a.employeeId,
);

const guarded = [updateEmployee, setEmployeeActive, deleteEmployee, addAttendance, updateAttendance] as const;
const guardKey = (arg: unknown) =>
  typeof arg === "string" ? arg : ((arg as { employeeId?: string; id?: string }).employeeId ?? (arg as { id: string }).id);

// ---- Slice -----------------------------------------------------------------

function upsertEmployee(state: EmployeesState, emp: Employee) {
  state.byId[emp.id] = { data: emp, status: "succeeded", error: null };
  const i = state.list.data.findIndex((e) => e.id === emp.id);
  if (i === -1) state.list.data.push(emp);
  else state.list.data[i] = emp;
}

function upsertAttendance(state: EmployeesState, record: Attendance) {
  const entry = (state.attendance[record.employeeId] ??= { data: [], status: "succeeded", error: null });
  const i = entry.data.findIndex((a) => a.id === record.id);
  if (i === -1) entry.data.push(record);
  else entry.data[i] = record;
}

const employeesSlice = createSlice({
  name: "employees",
  initialState,
  reducers: {
    employeeFiltersChanged(state, action: PayloadAction<Partial<Omit<EmployeeFilters, "page">>>) {
      Object.assign(state.filters, action.payload);
      state.filters.page = 1;
    },
    employeePageChanged(state, action: PayloadAction<number>) {
      state.filters.page = Math.max(1, action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployees.pending, (state) => {
        state.list.status = "loading";
        state.list.error = null;
      })
      .addCase(fetchEmployees.fulfilled, (state, action) => {
        state.list = { data: action.payload, status: "succeeded", error: null };
      })
      .addCase(fetchEmployees.rejected, (state, action) => {
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load employees." };
      })

      .addCase(fetchEmployee.pending, (state, action) => {
        const prev = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = { data: prev?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchEmployee.fulfilled, (state, action) => {
        const { attendance, ...employee } = action.payload;
        upsertEmployee(state, employee);
        state.attendance[employee.id] = { data: attendance, status: "succeeded", error: null };
      })
      .addCase(fetchEmployee.rejected, (state, action) => {
        state.byId[action.meta.arg] = { data: null, status: "failed", error: action.payload ?? { message: "Could not load this employee." } };
      })

      .addCase(fetchAttendance.pending, (state, action) => {
        const prev = state.attendance[action.meta.arg];
        state.attendance[action.meta.arg] = { data: prev?.data ?? [], status: "loading", error: null };
      })
      .addCase(fetchAttendance.fulfilled, (state, action) => {
        state.attendance[action.meta.arg] = { data: action.payload, status: "succeeded", error: null };
      })
      .addCase(fetchAttendance.rejected, (state, action) => {
        const prev = state.attendance[action.meta.arg];
        state.attendance[action.meta.arg] = {
          data: prev?.data ?? [],
          status: "failed",
          error: action.payload ?? { message: "Could not load attendance." },
        };
      })

      .addCase(createEmployee.fulfilled, (state, action) => upsertEmployee(state, action.payload))
      .addCase(updateEmployee.fulfilled, (state, action) => upsertEmployee(state, action.payload))
      .addCase(setEmployeeActive.fulfilled, (state, action) => upsertEmployee(state, action.payload))
      .addCase(deleteEmployee.fulfilled, (state, action) => {
        const id = action.payload;
        state.list.data = state.list.data.filter((e) => e.id !== id);
        delete state.byId[id];
        delete state.attendance[id];
      })
      .addCase(addAttendance.fulfilled, (state, action) => upsertAttendance(state, action.payload))
      .addCase(updateAttendance.fulfilled, (state, action) => upsertAttendance(state, action.payload))

      .addMatcher(isPending(...guarded), (state, action) => {
        state.busyIds.push(guardKey(action.meta.arg));
      })
      .addMatcher(isFulfilled(...guarded), (state, action) => {
        state.busyIds = state.busyIds.filter((id) => id !== guardKey(action.meta.arg));
      })
      .addMatcher(isRejected(...guarded), (state, action) => {
        state.busyIds = state.busyIds.filter((id) => id !== guardKey(action.meta.arg));
      });
  },
});

export const { employeeFiltersChanged, employeePageChanged } = employeesSlice.actions;
export default employeesSlice.reducer;

export const selectEmployees = (state: RootState) => state.employees;
export const selectEmployeeEntry = (id: string) => (state: RootState) => state.employees.byId[id];
export const selectAttendance = (id: string) => (state: RootState) => state.employees.attendance[id];

/** Search (name / phone / CNIC digits), role, active tab, sort by name or newest hire. */
export function filterEmployees(all: Employee[], f: EmployeeFilters): Employee[] {
  const q = f.search.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return all
    .filter((e) => (f.tab === "active" ? e.isActive : !e.isActive))
    .filter((e) => f.role === "all" || e.role === f.role)
    .filter((e) => !q || e.name.toLowerCase().includes(q) || (digits.length > 0 && (e.phone.includes(digits) || e.cnic.includes(digits))))
    .sort((a, b) => (f.sort === "name" ? a.name.localeCompare(b.name) : b.hireDate.localeCompare(a.hireDate)));
}
