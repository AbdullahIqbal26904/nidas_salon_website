export interface MfaStatus {
  mfaEnabled: boolean;
}

export interface MfaSetup {
  secret: string;
  /** data: URL of the QR code; render directly as an image. */
  qrCodeDataUrl: string;
  message?: string;
}

export interface MfaConfirmResult {
  /** 8 single-use recovery codes. Shown exactly once. */
  recoveryCodes: string[];
  message?: string;
}
