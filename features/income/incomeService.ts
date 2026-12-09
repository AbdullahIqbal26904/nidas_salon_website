import { api } from "@/lib/api/client";
import type { DataEnvelope } from "@/types/api";
import type { IncomeQuery, IncomeReport } from "./types";

/** Header carrying the owner password. Sent on income requests only, never globally. */
export const OWNER_PASSWORD_HEADER = "x-expense-owner-password";

export const incomeService = {
  async getIncome(query: IncomeQuery, ownerPassword: string, signal?: AbortSignal): Promise<IncomeReport> {
    const { data } = await api.get<DataEnvelope<IncomeReport>>("/api/income", {
      params: query,
      headers: { [OWNER_PASSWORD_HEADER]: ownerPassword },
      signal,
      // Year-long ranges return every record; give them more time than the default.
      timeout: 60_000,
    });
    return data.data;
  },
};
