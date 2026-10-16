// Prefix for the per-account localStorage flag. Keyed by email so two students sharing a device
// don't skip each other's terms.
const TERMS_ACCEPTED_KEY_PREFIX = 'topsprep.termsAccepted:';

/**
 * @description Remembers, on this device only, that the given account accepted the Terms &
 * Conditions — so a later sign-in doesn't show `/terms` again. Deliberately not a database column
 * (the terms gate nothing server-side); clearing site data just means the page shows once more.
 * Storage failures (private mode, blocked storage) are ignored for the same reason.
 * @param email - The signed-in student's email.
 */
export function rememberTermsAccepted(email: string): void {
  try {
    window.localStorage.setItem(`${TERMS_ACCEPTED_KEY_PREFIX}${email.toLowerCase()}`, '1');
  } catch {
    // Best-effort — see above.
  }
}

/**
 * @description Whether this device has seen the given account accept the Terms & Conditions.
 * `false` when storage is unavailable, so the student sees the terms rather than skipping them.
 * @param email - The signed-in student's email.
 */
export function hasAcceptedTermsOnDevice(email: string): boolean {
  try {
    return (
      window.localStorage.getItem(`${TERMS_ACCEPTED_KEY_PREFIX}${email.toLowerCase()}`) === '1'
    );
  } catch {
    return false;
  }
}

/**
 * @description Where a student without a goal level goes after signing in: onboarding, with the
 * Terms & Conditions first unless this device already saw them accept. Covers a student who
 * declined the terms right after sign-up (they see them again) without re-showing them to one
 * whose onboarding save simply failed.
 * @param email - The signed-in student's email.
 */
export function onboardingEntryPath(email: string): string {
  return hasAcceptedTermsOnDevice(email) ? '/onboarding' : '/terms?next=/onboarding';
}
