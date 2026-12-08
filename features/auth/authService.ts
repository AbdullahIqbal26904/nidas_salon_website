import { sessionApi } from "@/lib/api/client";
import type { AuthEnvelope, Credentials, LoginResult, MfaVerifyInput, Session } from "./types";

export const authService = {
  async login(credentials: Credentials): Promise<LoginResult> {
    const { data } = await sessionApi.post<AuthEnvelope<LoginResult>>("", credentials);
    return data.data;
  },

  async verifyMfa(input: MfaVerifyInput): Promise<Session> {
    const { data } = await sessionApi.post<AuthEnvelope<Session>>("/mfa", input);
    return data.data;
  },

  async getSession(): Promise<Session> {
    const { data } = await sessionApi.get<AuthEnvelope<Session>>("");
    return data.data;
  },

  async endSession(): Promise<void> {
    await sessionApi.delete("");
  },
};
