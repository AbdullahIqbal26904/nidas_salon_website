import { api } from "@/lib/api/client";
import { looksLikePhone, normalizePhone } from "@/lib/utils/phone";
import type { DataEnvelope, ListEnvelope } from "@/types/api";
import type { CreateCustomerBody, Customer, CustomerListQuery, UpdateCustomerBody } from "./types";

const BASE = "/api/customers";
/** Phones from the API are used exactly as stored, but always URL-encoded. */
const byPhone = (phone: string) => `${BASE}/${encodeURIComponent(phone)}`;

/**
 * One search box for both name and phone: digit-like input with 3+ digits
 * filters by phone, anything else by name. Empty filters are omitted (the API
 * rejects `search=` and phone filters shorter than 3 characters).
 */
export function buildCustomerListQuery(page: number, limit: number, term: string): CustomerListQuery {
  const query: CustomerListQuery = { page, limit };
  const trimmed = term.trim();
  if (!trimmed) return query;
  if (looksLikePhone(trimmed)) {
    const digits = normalizePhone(trimmed);
    if (digits.length >= 3) query.phone_number = digits.slice(0, 20);
  } else {
    query.search = trimmed.slice(0, 100);
  }
  return query;
}

export const customersService = {
  async list(query: CustomerListQuery) {
    const { data } = await api.get<ListEnvelope<Customer>>(BASE, { params: query });
    return { items: data.data, pagination: data.pagination };
  },

  async get(phone: string) {
    const { data } = await api.get<DataEnvelope<Customer>>(byPhone(phone));
    return data.data;
  },

  /** Find-or-create: an existing phone returns the existing customer unchanged. */
  async create(body: CreateCustomerBody) {
    const { data } = await api.post<DataEnvelope<Customer>>(BASE, body);
    return data.data;
  },

  async update(phone: string, body: UpdateCustomerBody) {
    const { data } = await api.put<DataEnvelope<Customer>>(byPhone(phone), body);
    return data.data;
  },

  /** 204, empty body. */
  async remove(phone: string) {
    await api.delete(byPhone(phone));
  },
};
