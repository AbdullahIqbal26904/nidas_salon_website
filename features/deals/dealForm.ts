import { endDateToIso, isoToDay, startDateToIso } from "./dealUtils";
import type { CreateDealBody, Deal, UpdateDealBody } from "./types";

/** Raw deal form values. Dates are "YYYY-MM-DD" (local); toggles off = no date. */
export interface DealFormValues {
  name: string;
  description: string;
  price: number;
  serviceIds: string[];
  startOn: boolean;
  start: string;
  endOn: boolean;
  end: string;
  isActive: boolean;
}

const sameIds = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

const dateIsos = (v: DealFormValues) => ({
  start: v.startOn && v.start ? startDateToIso(v.start) : undefined,
  end: v.endOn && v.end ? endDateToIso(v.end) : undefined,
});

/** Create body: unset dates and empty description are omitted (never null). */
export function buildCreateDealBody(v: DealFormValues): CreateDealBody {
  const { start, end } = dateIsos(v);
  return {
    name: v.name.trim(),
    ...(v.description.trim() && { description: v.description.trim() }),
    deal_price: v.price,
    service_ids: v.serviceIds,
    is_active: v.isActive,
    ...(start && { start_date: start }),
    ...(end && { end_date: end }),
  };
}

/**
 * Update body with only what changed:
 * - `service_ids` (the full list) only when the selection changed;
 * - if either date changed, BOTH set dates are sent so the server checks the range;
 * - dates are never sent as null (the API can't clear a date).
 */
export function buildDealChanges(deal: Deal, v: DealFormValues): UpdateDealBody {
  const changes: UpdateDealBody = {};
  if (v.name.trim() !== deal.name) changes.name = v.name.trim();
  if (v.description.trim() !== (deal.description ?? "")) changes.description = v.description.trim();
  if (v.price !== deal.deal_price) changes.deal_price = v.price;
  if (v.isActive !== deal.is_active) changes.is_active = v.isActive;
  if (!sameIds(v.serviceIds, deal.services.map((s) => s.id))) changes.service_ids = v.serviceIds;
  const startChanged = (v.startOn ? v.start : "") !== isoToDay(deal.start_date);
  const endChanged = (v.endOn ? v.end : "") !== isoToDay(deal.end_date);
  if (startChanged || endChanged) {
    const { start, end } = dateIsos(v);
    if (start) changes.start_date = start;
    if (end) changes.end_date = end;
  }
  return changes;
}
