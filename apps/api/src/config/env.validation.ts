import { plainToInstance, Type } from 'class-transformer';
import {
  IsBooleanString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

// Catches a truncated/whitespace-mangled paste at boot, naming the variable, instead of a
// confusing failure deep inside @prisma/adapter-pg once it tries to open a connection.
const POSTGRES_URL_PATTERN = /^postgres(ql)?:\/\/\S+$/;

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

/**
 * @description Shape and constraints for every environment variable apps/api reads, validated
 * once at boot via `ConfigModule.forRoot({ validate })` so a missing or malformed value fails
 * immediately, naming the variable, instead of surfacing later as `undefined` at a Prisma
 * adapter or JWT signer.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  // Explicit @Type() rather than relying on plainToInstance's `enableImplicitConversion` —
  // its design:type-reflection-based coercion isn't reliable for numeric fields across every
  // TS/class-transformer combination, and a silently-unconverted string fails IsInt/Min/Max
  // with a confusing error that never mentions the real cause.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3333;

  @IsString()
  @Matches(POSTGRES_URL_PATTERN, {
    message: 'DATABASE_URL must be a postgres(ql):// connection string',
  })
  DATABASE_URL!: string;

  // Not read by apps/api at runtime — only Prisma Migrate (packages/db/prisma.config.ts) and the
  // seed script use it, as separate processes. Optional here so the API doesn't refuse to boot
  // over a variable it never touches.
  @IsOptional()
  @IsString()
  @Matches(POSTGRES_URL_PATTERN, {
    message: 'DIRECT_URL must be a postgres(ql):// connection string',
  })
  DIRECT_URL?: string;

  @IsString()
  REDIS_URL!: string;

  // Max simultaneous Postgres connections *per API instance*. Each request that touches the
  // database borrows one for the length of its query; when all are busy, further requests wait in
  // line. With Neon's pooled endpoint (pgbouncer) in front, 20 is safe; raise it with load, but keep
  // (instances x this) below the pooler's client limit.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  DATABASE_POOL_MAX = 20;

  // Separate secrets for access vs. refresh tokens — a refresh token must never double as a
  // valid access token (docs/DEPLOYMENT.md §5).
  @IsString()
  @MinLength(32, { message: 'JWT_ACCESS_SECRET must be at least 32 characters' })
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(32, { message: 'JWT_REFRESH_SECRET must be at least 32 characters' })
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_EXPIRES_IN = '1h';

  @IsString()
  REFRESH_TOKEN_EXPIRES_IN = '7d';

  @IsOptional()
  @IsString()
  GOOGLE_OAUTH_CLIENT_ID = '';

  @IsOptional()
  @IsString()
  GOOGLE_OAUTH_CLIENT_SECRET = '';

  @IsOptional()
  @IsUrl({ require_tld: false })
  GOOGLE_OAUTH_CALLBACK_URL = 'http://localhost:3333/api/v1/auth/google/callback';

  // Base URL of the Student PWA — where a browser lands after /auth/google/callback finishes a
  // top-level navigation. Never carries the access token itself (see
  // GoogleOAuthExchangeService); only a short-lived one-time exchange code or an error code.
  @IsUrl({ require_tld: false })
  FRONTEND_URL = 'http://localhost:3000';

  // Base URL of the Admin panel — an ADMIN account's password-reset link points here instead of
  // FRONTEND_URL, so the admin finishes the reset on the app they actually sign in to.
  @IsUrl({ require_tld: false })
  ADMIN_FRONTEND_URL = 'http://localhost:3001';

  @IsOptional()
  @IsString()
  AI_API_KEY = '';

  // Gemini `generateContent` model id (ai-gateway/). Overridable per-env without a code change.
  @IsOptional()
  @IsString()
  AI_MODEL = 'gemini-2.5-flash';

  // Shared gate in front of every AI call (ai-gateway/), so one Mock Exam submission — or several
  // students at once — can't burst past the provider's quota. Set the per-minute figure to the
  // plan's requests-per-minute; 0 = no per-minute cap.
  // Groq (console.groq.com) — the first-choice AI provider; Gemini above is the backup. Leave
  // GROQ_API_KEY empty to run on Gemini alone. AI_PROVIDER_ORDER is a comma list, first = tried
  // first (`groq,gemini`); a provider without a key is skipped.
  @IsOptional()
  @IsString()
  GROQ_API_KEY = '';

  @IsOptional()
  @IsString()
  GROQ_MODEL = 'openai/gpt-oss-120b';

  @IsOptional()
  @IsString()
  AI_PROVIDER_ORDER = 'groq,gemini';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  AI_GROQ_MAX_CALLS_PER_MINUTE = 25;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  AI_MAX_CONCURRENT_CALLS = 4;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  AI_MAX_CALLS_PER_MINUTE = 30;

  @IsUrl({ require_tld: false })
  JUDGE0_BASE_URL!: string;

  // Sent as the `X-Auth-Token` header on every Judge0 call. Optional/empty-by-default so the API
  // still boots against a Judge0 instance that has authentication disabled; when the instance
  // requires it, an empty value surfaces as a clear 503 from ExecutionService rather than a
  // boot failure.
  @IsOptional()
  @IsString()
  JUDGE0_AUTH_TOKEN = '';

  // Comma-separated list of allowed client origins — never wildcarded (CONVENTIONS.md §4.8).
  @IsString()
  CORS_ALLOWED_ORIGINS!: string;

  @IsBooleanString()
  COOKIE_SECURE = 'false';

  @IsOptional()
  @IsString()
  COOKIE_DOMAIN?: string;

  // Reverse-proxy hops in front of the API (Express `trust proxy`). 0 locally (no proxy); 1 in
  // prod behind Caddy, so per-IP rate limits key on the real client IP — see main.ts.
  @Type(() => Number)
  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS = 0;

  // Mail module: sole path to the external email-sending API (Resend). Optional/empty-by-default
  // so the API still boots without it — MailService just logs and no-ops a send, same posture as
  // AI_API_KEY/JUDGE0_AUTH_TOKEN for their own external dependencies.
  @IsOptional()
  @IsString()
  RESEND_API_KEY = '';

  // Sender address; needs a Resend-verified domain (SPF/DKIM) before this can actually deliver in
  // production — see docs/DEPLOYMENT.md.
  @IsOptional()
  @IsString()
  MAIL_FROM_ADDRESS = 'no-reply@topsprep.app';

  @IsOptional()
  @IsString()
  MAIL_FROM_NAME = 'Pebble';

  // Storage module: sole choke point for the external object-storage API (design rule #6's
  // "one choke point per external service" pattern, extended to Backblaze B2 — chosen over
  // Cloudflare R2 because R2 requires a card on file to enable at all, even on its free tier).
  // Used today only for Content Bank context-block images
  // (`POST /admin/content-bank/images`). Optional/empty-by-default so the API still boots without
  // it in dev — StorageService throws a clear 503 if an upload request arrives unconfigured, same
  // posture as JUDGE0_AUTH_TOKEN.
  // The bucket's S3-compatible endpoint, e.g. "https://s3.us-west-004.backblazeb2.com" (shown on
  // the bucket's page in the B2 dashboard after creation) — StorageService parses the region
  // straight out of this host, so there's no separate region var to keep in sync with it.
  @IsOptional()
  @IsString()
  B2_ENDPOINT = '';

  @IsOptional()
  @IsString()
  B2_KEY_ID = '';

  @IsOptional()
  @IsString()
  B2_APPLICATION_KEY = '';

  @IsOptional()
  @IsString()
  B2_BUCKET_NAME = '';

  // This app's own externally-reachable base URL (no trailing slash) — the B2 bucket above is
  // kept Private (B2 requires a card on file to make a bucket Public, even on the free tier), so
  // a Content Bank image's `imageUrl` points here instead of at B2 directly:
  // `${API_PUBLIC_URL}/api/v1/images/content-bank/:filename` (`storage/storage.controller.ts`)
  // streams the object from B2 on every request. Defaults to the local dev API's own address;
  // override with the real API domain in prod, same as FRONTEND_URL/ADMIN_FRONTEND_URL.
  @IsUrl({ require_tld: false })
  API_PUBLIC_URL = 'http://localhost:3333';

  // How long a forgot-password reset link stays valid (PasswordResetService). Same "short expiry,
  // single-use" requirement docs/ARCHITECTURE.md §9 states for refresh tokens.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  PASSWORD_RESET_TOKEN_TTL_MINUTES = 30;

  // How long an email-verification link stays valid (EmailVerificationService). Longer than the
  // password-reset window on purpose — docs/ARCHITECTURE.md §9 requires verification before an
  // account is "fully active," but a student shouldn't lose a just-created account to a short
  // expiry if they don't check their inbox right away; resending supersedes the earlier link
  // either way.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  EMAIL_VERIFICATION_TOKEN_TTL_MINUTES = 1440;
}

/**
 * @description NestJS `ConfigModule` validate function — throws with every invalid/missing
 * variable named at once, plus the production-only cross-field rules from
 * docs/DEPLOYMENT.md §5 (COOKIE_SECURE and CORS_ALLOWED_ORIGINS are non-negotiable once
 * NODE_ENV=production).
 * @param config - Raw `process.env`-shaped object supplied by ConfigModule.
 */
export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n${errors.toString()}`);
  }

  // A refresh token is only kept from validating as an access token by its distinct signing
  // secret (see the `type` claim in AuthService#issueSession for the second line of defense) — a
  // copy-paste .env mistake setting both vars to the same value would silently defeat that with
  // no other signal, so this fails boot outright rather than becoming a runtime vulnerability.
  if (validated.JWT_ACCESS_SECRET === validated.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be the same value');
  }

  if (validated.NODE_ENV === NodeEnv.Production) {
    if (validated.COOKIE_SECURE !== 'true') {
      throw new Error('COOKIE_SECURE must be "true" when NODE_ENV=production');
    }
    if (!validated.CORS_ALLOWED_ORIGINS.trim()) {
      throw new Error('CORS_ALLOWED_ORIGINS is required when NODE_ENV=production');
    }
    // Without this, MailService silently no-ops every send (a logged warning, easy to miss) —
    // forgot-password would return its normal 200 and appear to work while never actually
    // delivering a reset link. Fail boot loudly instead of letting that ship unnoticed.
    if (!validated.RESEND_API_KEY.trim()) {
      throw new Error('RESEND_API_KEY is required when NODE_ENV=production');
    }
    // Without these, StorageService throws on every image upload — admins would be unable
    // to attach a new context-block image at all, with no warning until someone tries.
    // API_PUBLIC_URL isn't checked here — it has a non-empty default and the Caddy/API_DOMAIN
    // deploy process always sets it for real, same as FRONTEND_URL/ADMIN_FRONTEND_URL.
    if (
      !validated.B2_ENDPOINT.trim() ||
      !validated.B2_KEY_ID.trim() ||
      !validated.B2_APPLICATION_KEY.trim() ||
      !validated.B2_BUCKET_NAME.trim()
    ) {
      throw new Error(
        'B2_ENDPOINT, B2_KEY_ID, B2_APPLICATION_KEY and B2_BUCKET_NAME are all required when NODE_ENV=production',
      );
    }
  }

  return validated;
}
