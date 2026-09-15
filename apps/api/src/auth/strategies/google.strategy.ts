import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import {
  Strategy,
  type Profile,
  type StrategyOptions,
  type VerifyCallback,
} from 'passport-google-oauth20';
import { AppConfigService } from '../../config/index.js';
import { GoogleOAuthCallbackException } from '../exceptions/google-oauth-callback.exception.js';
import type { GoogleProfile } from '../interfaces/google-profile.interface.js';
import { deriveOAuthStateSigningKey, StatelessOAuthStateStore } from './oauth-state-store.js';

// Raw fields from Google's OAuth2 userinfo response that passport-google-oauth20 doesn't
// surface on the typed Profile — https://developers.google.com/identity/protocols/oauth2/openid-connect#obtainuserinfo
interface GoogleRawProfile {
  email_verified?: boolean;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: AppConfigService) {
    // Non-empty placeholder defaults let the app boot without Google OAuth configured (it's
    // explicitly optional per CLAUDE.md) — passport-google-oauth20 throws at *construction*
    // time on an empty clientID/clientSecret, so an empty-string default would crash the whole
    // app, not just leave /auth/google not working until real values are set.
    super({
      clientID: config.googleOAuthClientId || 'unconfigured-google-client-id',
      clientSecret: config.googleOAuthClientSecret || 'unconfigured-google-client-secret',
      callbackURL: config.googleOAuthCallbackUrl,
      scope: ['email', 'profile'],
      // Stateless CSRF `state` protection (docs/TO-RESOLVE.md #7) — passing an object here
      // (rather than `state: true`) makes passport-oauth2 use it as the state store directly,
      // bypassing its session-backed default entirely. See StatelessOAuthStateStore's doc comment.
      // Cast needed because @types/passport-google-oauth20 types `store` against
      // passport-oauth2's own `StateStore` interface (an undeclared transitive dependency, not
      // worth importing just for this one type) — the actual shape passport-oauth2 requires at
      // runtime (`store(req, cb)` / `verify(req, state, cb)`, checked via each method's real
      // `.length`) is exactly what StatelessOAuthStateStore implements.
      store: new StatelessOAuthStateStore(
        deriveOAuthStateSigningKey(config.jwtAccessSecret),
      ) as unknown as StrategyOptions['store'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      // An HttpException (not a plain Error) so it reaches GoogleAuthCallbackGuard/
      // GoogleOAuthRedirectFilter as a known, mappable failure instead of an opaque 500 —
      // docs/TO-RESOLVE.md #30.
      done(new GoogleOAuthCallbackException('missing_email'));
      return;
    }

    const googleProfile: GoogleProfile = {
      googleId: profile.id,
      email,
      emailVerified: (profile._json as GoogleRawProfile).email_verified === true,
    };
    done(null, googleProfile);
  }
}
