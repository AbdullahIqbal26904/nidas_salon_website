export interface Admin {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "owner";
  mfaEnabled: boolean;
  /**
   * Owner of the business (may open Income). Sessions from before the backend
   * added it have no value: treat missing as false.
   */
  isOwner?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** What the browser knows about the session. The JWT itself stays in an httpOnly cookie. */
export interface Session {
  admin: Admin;
  /** Token expiry, ms since epoch. */
  expiresAt: number;
}

export interface MfaChallenge {
  mfaPending: true;
  /** Valid for 5 minutes and only for /auth/mfa/verify. Keep in component state only. */
  mfaToken: string;
  message: string;
}

export type LoginResult = Session | MfaChallenge;

export const isMfaChallenge = (result: LoginResult): result is MfaChallenge =>
  "mfaPending" in result && result.mfaPending === true;

export interface Credentials {
  email: string;
  password: string;
}

export interface MfaVerifyInput {
  mfaToken: string;
  /** 6-digit authenticator code or 8-char recovery code. */
  token: string;
}

/** Auth-module response envelope. */
export interface AuthEnvelope<T> {
  status: "success";
  data: T;
  message?: string;
}
