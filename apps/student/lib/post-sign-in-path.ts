import type { AuthSession } from '@topsprep/types';

/**
 * @description Where a signed-in Student goes next, shared by the email/password sign-in and the
 * Google callback so the two can never disagree. Terms & Conditions come first until the account
 * has accepted them (saved on the account, so any device counts). Then no goal level means
 * onboarding never finished (the onboarding save always sets one) → onboarding; anyone with a goal
 * level goes to the dashboard.
 * @param user - The `user` from the `AuthSession` the backend returned.
 */
export function postSignInPath(
  user: Pick<AuthSession['user'], 'goalCompetencyLevel' | 'termsAcceptedAt'>,
): string {
  const destination = user.goalCompetencyLevel === null ? '/onboarding' : '/dashboard';
  return user.termsAcceptedAt === null ? `/terms?next=${destination}` : destination;
}
