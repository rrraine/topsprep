import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, type Profile, type VerifyCallback } from 'passport-google-oauth20';
import type { GoogleProfile } from '../interfaces/google-profile.interface.js';

// Raw fields from Google's OAuth2 userinfo response that passport-google-oauth20 doesn't
// surface on the typed Profile — https://developers.google.com/identity/protocols/oauth2/openid-connect#obtainuserinfo
interface GoogleRawProfile {
  email_verified?: boolean;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    // Non-empty placeholder defaults let the app boot without Google OAuth configured (it's
    // explicitly optional per CLAUDE.md) — passport-google-oauth20 throws at *construction*
    // time on an empty clientID/clientSecret, so an empty-string default would crash the whole
    // app, not just leave /auth/google not working until real values are set.
    super({
      clientID: config.get<string>('GOOGLE_OAUTH_CLIENT_ID') || 'unconfigured-google-client-id',
      clientSecret:
        config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET') || 'unconfigured-google-client-secret',
      callbackURL: config.get<string>(
        'GOOGLE_OAUTH_CALLBACK_URL',
        'http://localhost:3333/api/v1/auth/google/callback',
      ),
      scope: ['email', 'profile'],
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
      done(new Error('Google account has no email'));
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
