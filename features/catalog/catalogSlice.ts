import { createSlice, type Draft } from "@reduxjs/toolkit";
import { toApiError } from "@/lib/api/errors";
import { createAppThunk } from "@/store/hooks";
import type { RootState } from "@/store";
import type { ApiError, RequestStatus } from "@/types/api";
import { catalogService } from "./catalogService";
import type { Deal, Product, Service, ServiceCategory } from "./types";

interface Collection<T> {
  items: T[];
  status: RequestStatus;
  error: ApiError | null;
  /** Set when something (e.g. a sale) changed the data; the next visit refetches. */
  stale: boolean;
}

interface CatalogState {
  services: Collection<Service>;
  categories: Collection<ServiceCategory>;
  deals: Collection<Deal>;
  products: Collection<Product>;
}

const empty = <T>(): Collection<T> => ({ items: [], status: "idle", error: null, stale: false });

const initialState: CatalogState = {
  services: empty(),
  categories: empty(),
  deals: empty(),
  products: empty(),
};

type Key = keyof CatalogState;

/** Loads a collection once; again only when forced or marked stale. */
function makeLoader<K extends Key>(key: K, load: () => Promise<CatalogState[K]["items"]>) {
  return createAppThunk(
    `catalog/load/${key}`,
    async (_: { force?: boolean } | void, { rejectWithValue }) => {
      try {
        return await load();
      } catch (e) {
        return rejectWithValue(toApiError(e));
      }
    },
    {
      condition: (arg, { getState }) => {
        const c = getState().catalog[key];
        if (c.status === "loading") return false;
        return !!arg?.force || c.status !== "succeeded" || c.stale;
      },
    },
  );
}

export const loadServices = makeLoader("services", catalogService.services);
export const loadServiceCategories = makeLoader("categories", catalogService.serviceCategories);
export const loadDeals = makeLoader("deals", catalogService.deals);
export const loadProducts = makeLoader("products", catalogService.retailProducts);

/**
 * Actions after which product stock may have changed. Orders dispatch
 * productsInvalidated themselves; bookings with product lines change stock too.
 * Matched by type so this slice doesn't import the bookings feature.
 */
const STOCK_CHANGING_TYPES = new Set(["bookingDraft/save/fulfilled", "bookings/update/fulfilled", "bookings/delete/fulfilled"]);
export const isStockChangingAction = (action: { type: string }) => STOCK_CHANGING_TYPES.has(action.type);

const loaders = { services: loadServices, categories: loadServiceCategories, deals: loadDeals, products: loadProducts };

const catalogSlice = createSlice({
  name: "catalog",
  initialState,
  reducers: {
    /** Product stock changed (order created / updated / deleted). */
    productsInvalidated(state) {
      state.products.stale = true;
    },
    /** Deals were created / edited / deactivated: the pickers refetch on next use. */
    dealsInvalidated(state) {
      state.deals.stale = true;
    },
    /** Services changed: services and deals (which embed service names/prices) refetch. */
    servicesInvalidated(state) {
      state.services.stale = true;
      state.deals.stale = true;
    },
    /** Categories changed: categories, services (embed their category) and deals refetch. */
    categoriesInvalidated(state) {
      state.categories.stale = true;
      state.services.stale = true;
      state.deals.stale = true;
    },
  },
  extraReducers: (builder) => {
    for (const [key, thunk] of Object.entries(loaders) as [Key, (typeof loaders)[Key]][]) {
      builder
        .addCase(thunk.pending, (state) => {
          state[key].status = "loading";
          state[key].error = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          (state[key] as Draft<Collection<unknown>>).items = action.payload;
          state[key].status = "succeeded";
          state[key].stale = false;
        })
        .addCase(thunk.rejected, (state, action) => {
          state[key].status = "failed";
          state[key].error = action.payload ?? { message: "Could not load the catalog." };
        });
    }
    builder.addMatcher(
      (action) => isStockChangingAction(action),
      (state) => {
        state.products.stale = true;
      },
    );
  },
});

export const { productsInvalidated, dealsInvalidated, servicesInvalidated, categoriesInvalidated } = catalogSlice.actions;
export default catalogSlice.reducer;

export const selectCatalog = (state: RootState) => state.catalog;
