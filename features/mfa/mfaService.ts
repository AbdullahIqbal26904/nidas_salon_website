import { api } from "@/lib/api/client";
import type { AuthEnvelope } from "@/features/auth/types";
import type { MfaConfirmResult, MfaSetup, MfaStatus } from "./types";

export const mfaService = {
  async getStatus(): Promise<MfaStatus> {
    const { data } = await api.get<AuthEnvelope<MfaStatus>>("/admin/mfa/status");
    return data.data;
  },

  async setup(): Promise<MfaSetup> {
    const { data } = await api.post<AuthEnvelope<MfaSetup>>("/admin/mfa/setup");
    return data.data;
  },

  async confirm(token: string): Promise<MfaConfirmResult> {
    const { data } = await api.post<AuthEnvelope<MfaConfirmResult>>("/admin/mfa/confirm", { token });
    return data.data;
  },

  async disable(token: string): Promise<void> {
    await api.post("/admin/mfa/disable", { token });
  },

  async enable(token: string): Promise<void> {
    await api.post("/admin/mfa/enable", { token });
  },
};
