import 'reflect-metadata';
import { NodeEnv, validate } from './env.validation.js';

// Minimal set of required-with-no-default variables (see EnvironmentVariables) plus distinct
// JWT secrets — everything else falls back to its class field default.
function baseConfig(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    JUDGE0_BASE_URL: 'http://localhost:2358',
    CORS_ALLOWED_ORIGINS: 'http://localhost:3000',
    ...overrides,
  };
}

describe('validate', () => {
  it('accepts a config with distinct JWT access/refresh secrets', () => {
    expect(() => validate(baseConfig())).not.toThrow();
  });

  it('rejects JWT_ACCESS_SECRET and JWT_REFRESH_SECRET being the same value', () => {
    const sameSecret = 'c'.repeat(32);
    expect(() =>
      validate(baseConfig({ JWT_ACCESS_SECRET: sameSecret, JWT_REFRESH_SECRET: sameSecret })),
    ).toThrow('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be the same value');
  });

  it('still enforces the production-only cross-field rules after the secret check passes', () => {
    expect(() =>
      validate(baseConfig({ NODE_ENV: NodeEnv.Production, COOKIE_SECURE: 'false' })),
    ).toThrow('COOKIE_SECURE must be "true" when NODE_ENV=production');
  });

  it('rejects a missing RESEND_API_KEY when NODE_ENV=production', () => {
    expect(() =>
      validate(
        baseConfig({ NODE_ENV: NodeEnv.Production, COOKIE_SECURE: 'true', RESEND_API_KEY: '' }),
      ),
    ).toThrow('RESEND_API_KEY is required when NODE_ENV=production');
  });

  it('accepts a production config with RESEND_API_KEY and B2 vars set', () => {
    expect(() =>
      validate(
        baseConfig({
          NODE_ENV: NodeEnv.Production,
          COOKIE_SECURE: 'true',
          RESEND_API_KEY: 're_test_key',
          B2_ENDPOINT: 'https://s3.us-west-004.backblazeb2.com',
          B2_KEY_ID: 'key-id',
          B2_APPLICATION_KEY: 'application-key',
          B2_BUCKET_NAME: 'topsprep-prod',
        }),
      ),
    ).not.toThrow();
  });

  it('rejects a missing B2 config when NODE_ENV=production', () => {
    expect(() =>
      validate(
        baseConfig({
          NODE_ENV: NodeEnv.Production,
          COOKIE_SECURE: 'true',
          RESEND_API_KEY: 're_test_key',
        }),
      ),
    ).toThrow(
      'B2_ENDPOINT, B2_KEY_ID, B2_APPLICATION_KEY and B2_BUCKET_NAME are all required when NODE_ENV=production',
    );
  });
});
