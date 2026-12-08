/** The phone number is the customer's primary key; there is no id. */
export interface Customer {
  phone_number: string;
  /** Title Case (normalized by the database). */
  name: string;
  notes: string | null;
  created_at: string;
}

export interface CustomerListQuery {
  page?: number;
  limit?: number;
  /** Name contains (1–100 chars). Omit when empty. */
  search?: string;
  /** Phone contains (3–20 chars). Omit when shorter. */
  phone_number?: string;
}

export interface CreateCustomerBody {
  name: string;
  phone_number: string;
  notes?: string;
}

/** At least one field. `notes: ""` clears the notes; null is rejected. */
export interface UpdateCustomerBody {
  name?: string;
  phone_number?: string;
  notes?: string;
}
