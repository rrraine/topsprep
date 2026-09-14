import { describe, expect, it } from 'vitest';
import { GoogleStrategy } from './google.strategy.js';
import type { AppConfigService } from '../../config/index.js';

// Regression test: passport-google-oauth20's OAuth2Strategy throws at *construction* time on
// an empty clientID/clientSecret, so an empty-string default here would crash the whole app on
// boot — not just leave /auth/google not working — on a fresh checkout before someone
// configures real Google OAuth credentials (it's explicitly optional per CLAUDE.md).
describe('GoogleStrategy', () => {
  it('constructs without throwing when Google env vars are unset', () => {
    const config = {
      googleOAuthClientId: '',
      googleOAuthClientSecret: '',
      googleOAuthCallbackUrl: 'http://localhost:3333/api/v1/auth/google/callback',
      jwtAccessSecret: 'a-test-jwt-access-secret-at-least-32-chars',
    } as AppConfigService;
    expect(() => new GoogleStrategy(config)).not.toThrow();
  });
});
