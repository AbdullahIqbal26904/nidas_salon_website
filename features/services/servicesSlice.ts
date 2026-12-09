import { createSlice, isFulfilled, isPending, isRejected, type PayloadAction } from "@reduxjs/toolkit";
import { categoriesInvalidated, servicesInvalidated } from "@/features/catalog/catalogSlice";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, Pagination, RequestStatus } from "@/types/api";
import { servicesAdminService } from "./servicesAdminService";
import { priceRangeFilters } from "./serviceUtils";
import type { CreateCategoryBody, CreateServiceBody, Service, ServiceCategory, ServicesTab, UpdateCategoryBody, UpdateServiceBody } from "./types";

export const SERVICES_PAGE_SIZE = 20;

export interface ServicesQuery {
  tab: ServicesTab;
  page: number;
  limit: number;
  search: string;
  categoryId?: string;
  /** Raw inputs; validated when building the request. */
  minPrice: string;
  maxPrice: string;
}

interface ServicesState {
  query: ServicesQuery;
  list: {
    items: Service[];
    pagination: Pagination | null;
    status: RequestStatus;
    error: ApiError | null;
    requestId: string | null;
    version: number;
  };
  categories: { items: ServiceCategory[]; status: RequestStatus; error: ApiError | null };
  /** Services with a request in flight: their row actions are disabled (DELETE is two-step!). */
  busyIds: string[];
}

const DEFAULT_QUERY: ServicesQuery = { tab: "active", page: 1, limit: SERVICES_PAGE_SIZE, search: "", minPrice: "", maxPrice: "" };

const initialState: ServicesState = {
  query: DEFAULT_QUERY,
  list: { items: [], pagination: null, status: "idle", error: null, requestId: null, version: 0 },
  categories: { items: [], status: "idle", error: null },
  busyIds: [],
};

export function buildServiceFilters(query: ServicesQuery) {
  return {
    ...(query.search.trim() && { search: query.search.trim() }),
    ...(query.categoryId && { category_id: query.categoryId }),
    ...priceRangeFilters(query.minPrice, query.maxPrice).filters,
  };
}

// ---- Thunks ----------------------------------------------------------------

export const fetchServices = createAppThunk("services/fetchList", async (_: void, { getState, rejectWithValue }) => {
  const query = getState().services.query;
  try {
    return await servicesAdminService.list(query.tab, query.page, query.limit, buildServiceFilters(query));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const fetchCategories = createAppThunk("services/fetchCategories", async (_: void, { rejectWithValue }) => {
  try {
    return await servicesAdminService.listCategories();
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

/** Row-level service mutation: refuses to run twice for the same id at once. */
function serviceMutation<A, R>(type: string, idOf: (arg: A) => string, run: (arg: A) => Promise<R>) {
  return createAppThunk(
    type,
    async (arg: A, { dispatch, rejectWithValue }) => {
      try {
        const result = await run(arg);
        dispatch(servicesInvalidated());
        return result;
      } catch (e) {
        return rejectWithValue(toApiError(e));
      }
    },
    { condition: (arg, { getState }) => !getState().services.busyIds.includes(idOf(arg)) },
  );
}

export const createService = createAppThunk("services/create", async (body: CreateServiceBody, { dispatch, rejectWithValue }) => {
  try {
    const service = await servicesAdminService.create(body);
    dispatch(servicesInvalidated());
    return service;
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

export const updateService = serviceMutation(
  "services/update",
  (a: { id: string; changes: UpdateServiceBody }) => a.id,
  ({ id, changes }) => servicesAdminService.update(id, changes),
);
export const reactivateService = serviceMutation(
  "services/reactivate",
  (id: string) => id,
  (id) => servicesAdminService.update(id, { is_active: true }),
);
/** DELETE on an active service: deactivate. */
export const deactivateService = serviceMutation("services/deactivate", (id: string) => id, (id) => servicesAdminService.remove(id));
/** DELETE on a deactivated service: permanent (409 when it has history). */
export const deleteServicePermanently = serviceMutation(
  "services/deletePermanently",
  (id: string) => id,
  (id) => servicesAdminService.remove(id),
);

function categoryMutation<A, R>(type: string, run: (arg: A) => Promise<R>) {
  return createAppThunk(type, async (arg: A, { dispatch, rejectWithValue }) => {
    try {
      const result = await run(arg);
      dispatch(categoriesInvalidated());
      return result;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  });
}

export const createCategory = categoryMutation("services/createCategory", (body: CreateCategoryBody) =>
  servicesAdminService.createCategory(body),
);
export const updateCategory = categoryMutation("services/updateCategory", ({ id, changes }: { id: string; changes: UpdateCategoryBody }) =>
  servicesAdminService.updateCategory(id, changes),
);
export const deleteCategory = categoryMutation("services/deleteCategory", (id: string) => servicesAdminService.deleteCategory(id));

const rowMutations = [updateService, reactivateService, deactivateService, deleteServicePermanently] as const;
const allServiceMutations = [createService, ...rowMutations] as const;
const categoryMutations = [createCategory, updateCategory, deleteCategory] as const;

const rowId = (arg: unknown) => (typeof arg === "string" ? arg : (arg as { id: string }).id);

// ---- Slice -----------------------------------------------------------------

const servicesSlice = createSlice({
  name: "services",
  initialState,
  reducers: {
    serviceTabChanged(state, action: PayloadAction<ServicesTab>) {
      state.query.tab = action.payload;
      state.query.page = 1;
    },
    serviceFiltersChanged(state, action: PayloadAction<Partial<Pick<ServicesQuery, "search" | "categoryId" | "minPrice" | "maxPrice">>>) {
      Object.assign(state.query, action.payload);
      state.query.page = 1;
    },
    servicePageChanged(state, action: PayloadAction<number>) {
      state.query.page = Math.max(1, action.payload);
    },
    serviceFiltersReset(state) {
      state.query = { ...DEFAULT_QUERY, tab: state.query.tab };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchServices.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchServices.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        const { items, pagination } = action.payload;
        // Last row of the last page deactivated/deleted: step back a page.
        if (items.length === 0 && pagination.total_pages > 0 && state.query.page > pagination.total_pages) {
          state.query.page = pagination.total_pages;
          return;
        }
        state.list.items = items;
        state.list.pagination = pagination;
        state.list.status = "succeeded";
      })
      .addCase(fetchServices.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.status = "failed";
        state.list.error = action.payload ?? { message: "Could not load services." };
      })

      .addCase(fetchCategories.pending, (state) => {
        state.categories.status = "loading";
        state.categories.error = null;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.categories = { items: action.payload, status: "succeeded", error: null };
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        state.categories.status = "failed";
        state.categories.error = action.payload ?? { message: "Could not load categories." };
      })

      .addCase(createCategory.fulfilled, (state, action) => {
        state.categories.items.unshift(action.payload);
      })
      .addCase(updateCategory.fulfilled, (state, action) => {
        state.categories.items = state.categories.items.map((c) => (c.id === action.payload.id ? action.payload : c));
      })
      .addCase(deleteCategory.fulfilled, (state, action) => {
        state.categories.items = state.categories.items.filter((c) => c.id !== action.payload);
      })

      // Row busy flags (also guarded by each thunk's `condition`).
      .addMatcher(isPending(...rowMutations), (state, action) => {
        state.busyIds.push(rowId(action.meta.arg));
      })
      .addMatcher(isFulfilled(...rowMutations), (state, action) => {
        state.busyIds = state.busyIds.filter((id) => id !== rowId(action.meta.arg));
      })
      .addMatcher(isRejected(...rowMutations), (state, action) => {
        state.busyIds = state.busyIds.filter((id) => id !== rowId(action.meta.arg));
      })
      // Any service or category change: refetch the visible list (items may move tabs or change category names).
      .addMatcher(isFulfilled(...allServiceMutations, ...categoryMutations), (state) => {
        state.list.version++;
      });
  },
});

export const { serviceTabChanged, serviceFiltersChanged, servicePageChanged, serviceFiltersReset } = servicesSlice.actions;
export default servicesSlice.reducer;

export const selectServicesState = (state: RootState) => state.services;
