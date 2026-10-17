// Body of POST /auth/forgot-password (RequestPasswordResetDto).
export interface ForgotPasswordRequest {
  email: string;
}

// Body of POST /auth/reset-password (ResetPasswordDto). `token` is the raw value from the emailed
// `/reset-password?token=...` link.
export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

// Returned by both password-reset routes. Neither one issues a session — the flow is
// reset → log in (docs/ARCHITECTURE.md §9).
export interface PasswordResetResponse {
  message: string;
}
