export const CUSTOMERS_PATH = "/dashboard/customers";

export const customerPath = (phone: string) => `${CUSTOMERS_PATH}/${encodeURIComponent(phone)}`;
