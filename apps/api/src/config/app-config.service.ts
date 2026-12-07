import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from './env.validation.js';

/**
 * @description Typed, single-layer accessor for validated runtime configuration. Every module
 * reads config through this service instead of `process.env` or the raw `ConfigService`, so a
 * renamed or misspelled key is a compile error rather than a silent `undefined`.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  get isProduction(): boolean {
    return this.config.get('NODE_ENV', { infer: true }) === 'production';
  }

  get isTest(): boolean {
    return this.config.get('NODE_ENV', { infer: true }) === 'test';
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get trustProxyHops(): number {
    return this.config.get('TRUST_PROXY_HOPS', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get databasePoolMax(): number {
    return this.config.get('DATABASE_POOL_MAX', { infer: true });
  }

  get redisUrl(): string {
    return this.config.get('REDIS_URL', { infer: true });
  }

  get jwtAccessSecret(): string {
    return this.config.get('JWT_ACCESS_SECRET', { infer: true });
  }

  get jwtRefreshSecret(): string {
    return this.config.get('JWT_REFRESH_SECRET', { infer: true });
  }

  get jwtExpiresIn(): string {
    return this.config.get('JWT_EXPIRES_IN', { infer: true });
  }

  get refreshTokenExpiresIn(): string {
    return this.config.get('REFRESH_TOKEN_EXPIRES_IN', { infer: true });
  }

  get judge0BaseUrl(): string {
    return this.config.get('JUDGE0_BASE_URL', { infer: true });
  }

  get judge0AuthToken(): string {
    return this.config.get('JUDGE0_AUTH_TOKEN', { infer: true });
  }

  get aiApiKey(): string {
    return this.config.get('AI_API_KEY', { infer: true });
  }

  get aiModel(): string {
    return this.config.get('AI_MODEL', { infer: true });
  }

  get groqApiKey(): string {
    return this.config.get('GROQ_API_KEY', { infer: true });
  }

  get groqModel(): string {
    return this.config.get('GROQ_MODEL', { infer: true });
  }

  /** Provider names in the order they're tried, e.g. `['groq', 'gemini']`. */
  get aiProviderOrder(): string[] {
    return this.config
      .get('AI_PROVIDER_ORDER', { infer: true })
      .split(',')
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean);
  }

  get aiGroqMaxCallsPerMinute(): number {
    return this.config.get('AI_GROQ_MAX_CALLS_PER_MINUTE', { infer: true });
  }

  get aiMaxConcurrentCalls(): number {
    return this.config.get('AI_MAX_CONCURRENT_CALLS', { infer: true });
  }

  get aiMaxCallsPerMinute(): number {
    return this.config.get('AI_MAX_CALLS_PER_MINUTE', { infer: true });
  }

  get googleOAuthClientId(): string {
    return this.config.get('GOOGLE_OAUTH_CLIENT_ID', { infer: true });
  }

  get googleOAuthClientSecret(): string {
    return this.config.get('GOOGLE_OAUTH_CLIENT_SECRET', { infer: true });
  }

  get googleOAuthCallbackUrl(): string {
    return this.config.get('GOOGLE_OAUTH_CALLBACK_URL', { infer: true });
  }

  /**
   * @description Base URL of the Student PWA, with any trailing slash stripped so callers can
   * always concatenate a leading-slash path (e.g. `${frontendUrl}/auth/callback`) without
   * producing a double slash.
   */
  get frontendUrl(): string {
    return this.config.get('FRONTEND_URL', { infer: true }).replace(/\/+$/, '');
  }

  /**
   * @description Base URL of the Admin panel, trailing slash stripped like `frontendUrl`. Only
   * used for an ADMIN account's password-reset link — everything else lands on the Student PWA.
   */
  get adminFrontendUrl(): string {
    return this.config.get('ADMIN_FRONTEND_URL', { infer: true }).replace(/\/+$/, '');
  }

  /**
   * @description Parsed, trimmed list of allowed client origins from the comma-separated
   * `CORS_ALLOWED_ORIGINS` env var, ready to hand straight to `app.enableCors({ origin })`.
   */
  get corsAllowedOrigins(): string[] {
    return this.config
      .get('CORS_ALLOWED_ORIGINS', { infer: true })
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
  }

  get cookieSecure(): boolean {
    return this.config.get('COOKIE_SECURE', { infer: true }) === 'true';
  }

  get cookieDomain(): string | undefined {
    return this.config.get('COOKIE_DOMAIN', { infer: true });
  }

  get resendApiKey(): string {
    return this.config.get('RESEND_API_KEY', { infer: true });
  }

  get mailFromAddress(): string {
    return this.config.get('MAIL_FROM_ADDRESS', { infer: true });
  }

  get mailFromName(): string {
    return this.config.get('MAIL_FROM_NAME', { infer: true });
  }

  get passwordResetTokenTtlMinutes(): number {
    return this.config.get('PASSWORD_RESET_TOKEN_TTL_MINUTES', { infer: true });
  }

  get emailVerificationTokenTtlMinutes(): number {
    return this.config.get('EMAIL_VERIFICATION_TOKEN_TTL_MINUTES', { infer: true });
  }

  get b2Endpoint(): string {
    return this.config.get('B2_ENDPOINT', { infer: true });
  }

  get b2KeyId(): string {
    return this.config.get('B2_KEY_ID', { infer: true });
  }

  get b2ApplicationKey(): string {
    return this.config.get('B2_APPLICATION_KEY', { infer: true });
  }

  get b2BucketName(): string {
    return this.config.get('B2_BUCKET_NAME', { infer: true });
  }

  /** Trailing slash stripped, like `frontendUrl`. */
  get apiPublicUrl(): string {
    return this.config.get('API_PUBLIC_URL', { infer: true }).replace(/\/+$/, '');
  }
}
