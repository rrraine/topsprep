/** Why a `POST /auth/forgot-password` call failed — each maps to its own on-form message. */
export type ForgotPasswordFailureKind =
  'invalid-email' | 'rate-limited' | 'unavailable' | 'unknown';

/** Why a `POST /auth/reset-password` call failed — each maps to its own message. */
export type ResetPasswordFailureKind =
  'invalid-link' | 'weak-new-password' | 'rate-limited' | 'unavailable' | 'unknown';

/**
 * Shown after every forgot-password submit that the backend accepts, whether or not the email
 * belongs to an account — the same wording as the backend's generic response, so the page never
 * hints at which emails exist (anti-enumeration, docs/ARCHITECTURE.md §9).
 */
export const FORGOT_PASSWORD_SENT_MESSAGE =
  'If an account exists for that email, a reset link has been sent.';

/** Hint under the forgot-password form: Google-only accounts have no password to reset. */
export const FORGOT_PASSWORD_GOOGLE_HINT =
  'Signed up with Google? Use Continue with Google instead.';

/** Shown once a reset succeeds — the backend signs the user out everywhere and never logs them in. */
export const RESET_PASSWORD_SUCCESS_MESSAGE = 'Password updated. Please log in.';

/** On-form copy for each forgot-password failure — shared so the two apps never drift apart. */
export const FORGOT_PASSWORD_FAILURE_MESSAGES: Record<ForgotPasswordFailureKind, string> = {
  'invalid-email': 'Please enter a valid email address.',
  'rate-limited': 'Too many requests. Please wait a few minutes and try again.',
  unavailable: 'Unable to reach TOPSPREP right now. Please try again shortly.',
  unknown: "Couldn't send a reset link. Please try again.",
};

/** Copy for each reset-password failure — shared so the two apps never drift apart. */
export const RESET_PASSWORD_FAILURE_MESSAGES: Record<ResetPasswordFailureKind, string> = {
  'invalid-link': 'This reset link is invalid or has expired.',
  'weak-new-password':
    'Your new password must be 8–72 characters and include an uppercase letter, a lowercase letter, and a number.',
  'rate-limited': 'Too many attempts. Please wait a few minutes and try again.',
  unavailable: 'Unable to reach TOPSPREP right now. Please try again shortly.',
  unknown: "Couldn't update your password. Please try again.",
};

/**
 * @description Classifies a failed forgot-password call by HTTP status. `status` is `null` for a
 * network failure (no response at all).
 * @param status - The HTTP status, or `null` if the request never got a response.
 */
export function classifyForgotPasswordFailure(status: number | null): ForgotPasswordFailureKind {
  if (status === null || status >= 500) return 'unavailable';
  if (status === 429) return 'rate-limited';
  if (status === 400) return 'invalid-email';
  return 'unknown';
}

/**
 * @description Classifies a failed reset-password call by HTTP status. A 400 is either a bad
 * token (invalid, used, expired, or malformed) or a weak new password — the only case told apart
 * by the backend's message: class-validator names the failing field (`newPassword ...`), so any
 * 400 that doesn't mention it is about the link.
 * @param status - The HTTP status, or `null` if the request never got a response.
 * @param message - The response body's `message`, flattened to one string.
 */
export function classifyResetPasswordFailure(
  status: number | null,
  message: string,
): ResetPasswordFailureKind {
  if (status === null || status >= 500) return 'unavailable';
  if (status === 429) return 'rate-limited';
  if (status === 400) {
    return message.toLowerCase().includes('newpassword') ? 'weak-new-password' : 'invalid-link';
  }
  return 'unknown';
}
