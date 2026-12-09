import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import { isStockChangingAction, productsInvalidated } from "@/features/catalog/catalogSlice";
import { toApiError } from "@/lib/api/errors";
import { resolveDateRange, type DateRange } from "@/lib/utils/dates";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, Pagination, RequestStatus } from "@/types/api";
import { productsService } from "./productsService";
import { isBrandGone, isProductGone } from "./productUtils";
import type {
  Brand,
  BrandBody,
  CreateMovementBody,
  CreateProductBody,
  LowStockProduct,
  MovementListQuery,
  MovementType,
  Product,
  ProductListQuery,
  ProductType,
  StockMovement,
  UpdateProductBody,
} from "./types";

export const PRODUCTS_PAGE_SIZE = 20;
export const MOVEMENTS_PAGE_SIZE = 20;
export const LOW_STOCK_PAGE_SIZE = 20;

export interface ProductFilters {
  search: string;
  brandId: string;
  type: ProductType | "all";
  page: number;
}

export interface MovementFilters {
  type: MovementType | "";
  range: DateRange;
  page: number;
}

interface Entry<T> {
  data: T | null;
  status: RequestStatus;
  error: ApiError | null;
}

interface MovementsEntry {
  items: StockMovement[];
  pagination: Pagination | null;
  status: RequestStatus;
  error: ApiError | null;
  requestId: string | null;
  filters: MovementFilters;
  /** Bumped when a movement is recorded (or stock is edited) for this product. */
  version: number;
}

interface ProductsState {
  filters: ProductFilters;
  list: {
    items: Product[];
    pagination: Pagination | null;
    status: RequestStatus;
    error: ApiError | null;
    requestId: string | null;
    /** Bumped by every product, stock, brand, order or booking change; pages refetch on it. */
    version: number;
  };
  byId: Record<string, Entry<Product>>;
  movements: Record<string, MovementsEntry>;
  brands: { items: Brand[]; status: RequestStatus; error: ApiError | null };
  lowStock: {
    items: LowStockProduct[];
    pagination: Pagination | null;
    status: RequestStatus;
    error: ApiError | null;
    requestId: string | null;
    multiplier: number;
    page: number;
    /** Products at or below their reorder level (multiplier 1), for the header button. */
    count: number | null;
  };
  busyIds: string[];
}

const DEFAULT_MOVEMENT_FILTERS: MovementFilters = { type: "", range: { preset: "all" }, page: 1 };

const initialState: ProductsState = {
  filters: { search: "", brandId: "", type: "all", page: 1 },
  list: { items: [], pagination: null, status: "idle", error: null, requestId: null, version: 0 },
  byId: {},
  movements: {},
  brands: { items: [], status: "idle", error: null },
  lowStock: { items: [], pagination: null, status: "idle", error: null, requestId: null, multiplier: 1, page: 1, count: null },
  busyIds: [],
};

export function buildProductQuery(f: ProductFilters): ProductListQuery {
  const search = f.search.trim();
  return {
    page: f.page,
    limit: PRODUCTS_PAGE_SIZE,
    ...(search && { search }),
    ...(f.brandId && { brand_id: f.brandId }),
    ...(f.type !== "all" && { product_type: f.type }),
  };
}

export function buildMovementQuery(f: MovementFilters, now = new Date()): MovementListQuery {
  return {
    page: f.page,
    limit: MOVEMENTS_PAGE_SIZE,
    ...(f.type && { movement_type: f.type }),
    ...resolveDateRange(f.range, now),
  };
}

const byName = (a: Brand, b: Brand) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
const rejected = (e: unknown) => toApiError(e);

// ---- Products ------------------------------------------------------------------

export const fetchProducts = createAppThunk("products/fetchList", async (_: void, { getState, rejectWithValue, signal }) => {
  try {
    return await productsService.list(buildProductQuery(getState().products.filters), signal);
  } catch (e) {
    return rejectWithValue(rejected(e));
  }
});

export const fetchProduct = createAppThunk("products/fetchOne", async (id: string, { rejectWithValue }) => {
  try {
    return await productsService.get(id);
  } catch (e) {
    return rejectWithValue(rejected(e));
  }
});

export const createProduct = createAppThunk("products/create", async (body: CreateProductBody, { dispatch, rejectWithValue }) => {
  try {
    const product = await productsService.create(body);
    dispatch(productsInvalidated());
    return product;
  } catch (e) {
    const error = rejected(e);
    if (isBrandGone(error)) dispatch(fetchBrands());
    return rejectWithValue(error);
  }
});

export const updateProduct = createAppThunk(
  "products/update",
  async ({ id, changes }: { id: string; changes: UpdateProductBody }, { dispatch, rejectWithValue }) => {
    try {
      const product = await productsService.update(id, changes);
      dispatch(productsInvalidated());
      return product;
    } catch (e) {
      const error = rejected(e);
      if (isBrandGone(error)) dispatch(fetchBrands());
      if (isProductGone(error)) dispatch(productsInvalidated());
      return rejectWithValue(error);
    }
  },
  { condition: ({ id }, { getState }) => !getState().products.busyIds.includes(id) },
);

export const deleteProduct = createAppThunk(
  "products/delete",
  async (id: string, { dispatch, rejectWithValue }) => {
    try {
      const result = await productsService.remove(id);
      dispatch(productsInvalidated());
      return result;
    } catch (e) {
      const error = rejected(e);
      if (isProductGone(error)) dispatch(productsInvalidated());
      return rejectWithValue(error);
    }
  },
  { condition: (id, { getState }) => !getState().products.busyIds.includes(id) },
);

/** Restock / counter sale / correction. The response carries the updated product. */
export const addStockMovement = createAppThunk(
  "products/addMovement",
  async ({ id, body }: { id: string; body: CreateMovementBody }, { dispatch, rejectWithValue }) => {
    try {
      const result = await productsService.addMovement(id, body);
      dispatch(productsInvalidated());
      return result;
    } catch (e) {
      const error = rejected(e);
      if (isProductGone(error)) dispatch(productsInvalidated());
      return rejectWithValue(error);
    }
  },
  { condition: ({ id }, { getState }) => !getState().products.busyIds.includes(id) },
);

export const fetchMovements = createAppThunk(
  "products/fetchMovements",
  async (id: string, { getState, rejectWithValue, signal }) => {
    const filters = getState().products.movements[id]?.filters ?? DEFAULT_MOVEMENT_FILTERS;
    try {
      return await productsService.movements(id, buildMovementQuery(filters), signal);
    } catch (e) {
      return rejectWithValue(rejected(e));
    }
  },
);

export const fetchLowStock = createAppThunk("products/fetchLowStock", async (_: void, { getState, rejectWithValue, signal }) => {
  const { page, multiplier } = getState().products.lowStock;
  try {
    return await productsService.lowStock({ page, limit: LOW_STOCK_PAGE_SIZE, threshold_multiplier: multiplier }, signal);
  } catch (e) {
    return rejectWithValue(rejected(e));
  }
});

/** Just the number for the "Low stock (n)" button. */
export const fetchLowStockCount = createAppThunk("products/fetchLowStockCount", async (_: void, { rejectWithValue, signal }) => {
  try {
    const res = await productsService.lowStock({ page: 1, limit: 1, threshold_multiplier: 1 }, signal);
    return res.pagination.total;
  } catch (e) {
    return rejectWithValue(rejected(e));
  }
});

// ---- Brands ----------------------------------------------------------------------

export const fetchBrands = createAppThunk(
  "products/fetchBrands",
  async (_: void, { rejectWithValue }) => {
    try {
      return await productsService.listAllBrands();
    } catch (e) {
      return rejectWithValue(rejected(e));
    }
  },
  { condition: (_, { getState }) => getState().products.brands.status !== "loading" },
);

export const createBrand = createAppThunk("products/createBrand", async (body: BrandBody, { rejectWithValue }) => {
  try {
    return await productsService.createBrand(body);
  } catch (e) {
    return rejectWithValue(rejected(e));
  }
});

export const updateBrand = createAppThunk(
  "products/updateBrand",
  async ({ id, changes }: { id: string; changes: Partial<BrandBody> }, { dispatch, rejectWithValue }) => {
    try {
      const brand = await productsService.updateBrand(id, changes);
      // Product rows embed the brand.
      dispatch(productsInvalidated());
      return brand;
    } catch (e) {
      const error = rejected(e);
      if (isBrandGone(error)) dispatch(fetchBrands());
      return rejectWithValue(error);
    }
  },
  { condition: ({ id }, { getState }) => !getState().products.busyIds.includes(id) },
);

export const deleteBrand = createAppThunk(
  "products/deleteBrand",
  async (id: string, { dispatch, rejectWithValue }) => {
    try {
      return await productsService.removeBrand(id);
    } catch (e) {
      const error = rejected(e);
      if (isBrandGone(error)) dispatch(fetchBrands());
      return rejectWithValue(error);
    }
  },
  { condition: (id, { getState }) => !getState().products.busyIds.includes(id) },
);

// ---- Slice -----------------------------------------------------------------------

function cacheProduct(state: ProductsState, product: Product) {
  state.byId[product.id] = { data: product, status: "succeeded", error: null };
  const i = state.list.items.findIndex((p) => p.id === product.id);
  if (i >= 0) state.list.items[i] = product;
}

function movementsEntry(state: ProductsState, id: string): MovementsEntry {
  return (state.movements[id] ??= {
    items: [],
    pagination: null,
    status: "idle",
    error: null,
    requestId: null,
    filters: DEFAULT_MOVEMENT_FILTERS,
    version: 0,
  });
}

const busyAdd = (state: ProductsState, id: string) => {
  if (!state.busyIds.includes(id)) state.busyIds.push(id);
};
const busyRemove = (state: ProductsState, id: string) => {
  state.busyIds = state.busyIds.filter((x) => x !== id);
};

const productsSlice = createSlice({
  name: "products",
  initialState,
  reducers: {
    productFiltersChanged(state, action: PayloadAction<Partial<Omit<ProductFilters, "page">>>) {
      Object.assign(state.filters, action.payload, { page: 1 });
    },
    productPageChanged(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
    movementFiltersChanged(state, action: PayloadAction<{ id: string; changes: Partial<Omit<MovementFilters, "page">> }>) {
      const entry = movementsEntry(state, action.payload.id);
      entry.filters = { ...entry.filters, ...action.payload.changes, page: 1 };
    },
    movementPageChanged(state, action: PayloadAction<{ id: string; page: number }>) {
      movementsEntry(state, action.payload.id).filters.page = action.payload.page;
    },
    lowStockChanged(state, action: PayloadAction<{ multiplier?: number; page?: number }>) {
      if (action.payload.multiplier !== undefined) {
        state.lowStock.multiplier = action.payload.multiplier;
        state.lowStock.page = 1;
      }
      if (action.payload.page !== undefined) state.lowStock.page = action.payload.page;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state, action) => {
        state.list.status = "loading";
        state.list.error = null;
        state.list.requestId = action.meta.requestId;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        const { data, pagination } = action.payload;
        state.list.requestId = null;
        // A delete emptied the last page: step back (the page refetches).
        if (data.length === 0 && state.filters.page > 1 && pagination.total_pages > 0) {
          state.filters.page = pagination.total_pages;
          return;
        }
        state.list.status = "succeeded";
        state.list.items = data;
        state.list.pagination = pagination;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return;
        state.list.requestId = null;
        state.list.status = action.meta.aborted ? "idle" : "failed";
        if (!action.meta.aborted) state.list.error = action.payload ?? { message: "Could not load products." };
      })

      .addCase(fetchProduct.pending, (state, action) => {
        const prev = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = { data: prev?.data ?? null, status: "loading", error: null };
      })
      .addCase(fetchProduct.fulfilled, (state, action) => cacheProduct(state, action.payload))
      .addCase(fetchProduct.rejected, (state, action) => {
        const prev = state.byId[action.meta.arg];
        state.byId[action.meta.arg] = {
          data: isProductGone(action.payload) ? null : (prev?.data ?? null),
          status: "failed",
          error: action.payload ?? { message: "Could not load the product." },
        };
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        state.byId[action.payload.id] = { data: action.payload, status: "succeeded", error: null };
      })
      .addCase(updateProduct.fulfilled, (state, action) => {
        cacheProduct(state, action.payload);
        // A stock edit through PUT creates an adjustment movement.
        if (action.meta.arg.changes.current_stock !== undefined) movementsEntry(state, action.payload.id).version += 1;
      })
      .addCase(deleteProduct.fulfilled, (state, action) => {
        delete state.byId[action.meta.arg];
        delete state.movements[action.meta.arg];
        state.list.items = state.list.items.filter((p) => p.id !== action.meta.arg);
      })
      .addCase(addStockMovement.fulfilled, (state, action) => {
        cacheProduct(state, action.payload.product);
        const lowIdx = state.lowStock.items.findIndex((p) => p.id === action.payload.product.id);
        if (lowIdx >= 0) {
          const p = action.payload.product;
          state.lowStock.items[lowIdx] = { ...p, stock_gap: p.reorder_level - p.current_stock };
        }
        movementsEntry(state, action.meta.arg.id).version += 1;
      })

      .addCase(fetchMovements.pending, (state, action) => {
        const entry = movementsEntry(state, action.meta.arg);
        entry.status = "loading";
        entry.error = null;
        entry.requestId = action.meta.requestId;
      })
      .addCase(fetchMovements.fulfilled, (state, action) => {
        const entry = movementsEntry(state, action.meta.arg);
        if (entry.requestId !== action.meta.requestId) return;
        entry.requestId = null;
        entry.status = "succeeded";
        entry.items = action.payload.data;
        entry.pagination = action.payload.pagination;
      })
      .addCase(fetchMovements.rejected, (state, action) => {
        const entry = movementsEntry(state, action.meta.arg);
        if (entry.requestId !== action.meta.requestId) return;
        entry.requestId = null;
        entry.status = action.meta.aborted ? "idle" : "failed";
        if (!action.meta.aborted) entry.error = action.payload ?? { message: "Could not load stock history." };
      })

      .addCase(fetchLowStock.pending, (state, action) => {
        state.lowStock.status = "loading";
        state.lowStock.error = null;
        state.lowStock.requestId = action.meta.requestId;
      })
      .addCase(fetchLowStock.fulfilled, (state, action) => {
        if (state.lowStock.requestId !== action.meta.requestId) return;
        state.lowStock.requestId = null;
        state.lowStock.status = "succeeded";
        state.lowStock.items = action.payload.data;
        state.lowStock.pagination = action.payload.pagination;
        if (state.lowStock.multiplier === 1) state.lowStock.count = action.payload.pagination.total;
      })
      .addCase(fetchLowStock.rejected, (state, action) => {
        if (state.lowStock.requestId !== action.meta.requestId) return;
        state.lowStock.requestId = null;
        state.lowStock.status = action.meta.aborted ? "idle" : "failed";
        if (!action.meta.aborted) state.lowStock.error = action.payload ?? { message: "Could not load the low-stock report." };
      })
      .addCase(fetchLowStockCount.fulfilled, (state, action) => {
        state.lowStock.count = action.payload;
      })

      .addCase(fetchBrands.pending, (state) => {
        state.brands.status = "loading";
        state.brands.error = null;
      })
      .addCase(fetchBrands.fulfilled, (state, action) => {
        state.brands.status = "succeeded";
        state.brands.items = [...action.payload].sort(byName);
      })
      .addCase(fetchBrands.rejected, (state, action) => {
        state.brands.status = "failed";
        state.brands.error = action.payload ?? { message: "Could not load brands." };
      })
      .addCase(createBrand.fulfilled, (state, action) => {
        state.brands.items = [...state.brands.items.filter((b) => b.id !== action.payload.id), action.payload].sort(byName);
      })
      .addCase(updateBrand.fulfilled, (state, action) => {
        const b = action.payload;
        state.brands.items = state.brands.items.map((x) => (x.id === b.id ? b : x)).sort(byName);
        const patch = (p: Product) => {
          if (p.brand_id === b.id) p.brand = { id: b.id, name: b.name, contact_person: b.contact_person };
        };
        state.list.items.forEach(patch);
        Object.values(state.byId).forEach((e) => e.data && patch(e.data));
      })
      .addCase(deleteBrand.fulfilled, (state, action) => {
        state.brands.items = state.brands.items.filter((b) => b.id !== action.meta.arg);
        if (state.filters.brandId === action.meta.arg) {
          state.filters.brandId = "";
          state.filters.page = 1;
        }
      })

      // Stock or embedded data may have changed: lists refetch.
      .addMatcher(
        (action) => productsInvalidated.match(action) || isStockChangingAction(action),
        (state) => {
          state.list.version += 1;
        },
      )

      // Busy flags (pending is dispatched synchronously, so the thunk conditions see them).
      .addMatcher(
        isAnyOf(updateProduct.pending, addStockMovement.pending, updateBrand.pending),
        (state, action) => busyAdd(state, action.meta.arg.id),
      )
      .addMatcher(isAnyOf(deleteProduct.pending, deleteBrand.pending), (state, action) => busyAdd(state, action.meta.arg))
      .addMatcher(
        isAnyOf(
          updateProduct.fulfilled,
          updateProduct.rejected,
          addStockMovement.fulfilled,
          addStockMovement.rejected,
          updateBrand.fulfilled,
          updateBrand.rejected,
        ),
        (state, action) => busyRemove(state, action.meta.arg.id),
      )
      .addMatcher(
        isAnyOf(deleteProduct.fulfilled, deleteProduct.rejected, deleteBrand.fulfilled, deleteBrand.rejected),
        (state, action) => busyRemove(state, action.meta.arg),
      );
  },
});

export const { productFiltersChanged, productPageChanged, movementFiltersChanged, movementPageChanged, lowStockChanged } =
  productsSlice.actions;
export default productsSlice.reducer;

export const selectProducts = (state: RootState) => state.products;
export const selectProductEntry = (id: string) => (state: RootState) => state.products.byId[id];
export const selectMovements = (id: string) => (state: RootState) => state.products.movements[id];
export { DEFAULT_MOVEMENT_FILTERS };
