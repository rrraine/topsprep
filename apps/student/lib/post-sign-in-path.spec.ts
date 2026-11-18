import { describe, expect, it } from 'vitest';
import { postSignInPath } from './post-sign-in-path';

const ACCEPTED = new Date('2026-11-01T00:00:00.000Z');

describe('postSignInPath', () => {
  it('sends a brand-new account to Terms, then onboarding', () => {
    expect(postSignInPath({ goalCompetencyLevel: null, termsAcceptedAt: null })).toBe(
      '/terms?next=/onboarding',
    );
  });

  it('skips Terms once accepted but still finishes onboarding', () => {
    expect(postSignInPath({ goalCompetencyLevel: null, termsAcceptedAt: ACCEPTED })).toBe(
      '/onboarding',
    );
  });

  it('sends an onboarded student straight to the dashboard (the Google redirect bug)', () => {
    expect(postSignInPath({ goalCompetencyLevel: 3, termsAcceptedAt: ACCEPTED })).toBe(
      '/dashboard',
    );
  });

  it('still asks an onboarded student who has not accepted Terms to accept first', () => {
    expect(postSignInPath({ goalCompetencyLevel: 3, termsAcceptedAt: null })).toBe(
      '/terms?next=/dashboard',
    );
  });
});
