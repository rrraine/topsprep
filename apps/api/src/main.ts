import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';
import { GlobalExceptionFilter, PrismaExceptionFilter } from './common/filters/index.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(AppConfigService);

  // Behind a reverse proxy (Caddy in prod, infra/docker-compose.prod.yml), trust its
  // X-Forwarded-For so `req.ip` — and therefore every per-IP rate limit — is the real client
  // rather than the proxy. Without this, all users would share one per-IP throttle bucket.
  if (config.trustProxyHops > 0) {
    app.set('trust proxy', config.trustProxyHops);
  }

  // Standard security headers on every response: HSTS (HTTPS only), `nosniff`, no framing,
  // `Referrer-Policy: no-referrer`, and a locked-down CSP (this API only returns JSON, so the
  // default `default-src 'self'` policy costs nothing). Registered first so even error responses
  // and CORS preflights carry them.
  app.use(helmet());

  // Auth API's CORS policy is locked to known client origins only — never wildcarded
  // (CONVENTIONS.md §4.8, ARCHITECTURE.md §9). `credentials: true` is required for the
  // refresh-token cookie to be sent cross-origin from the Student/Admin clients.
  // `Retry-After` is exposed so the clients can tell a rate-limited user exactly how long to wait
  // (browsers hide non-safelisted response headers from cross-origin scripts by default).
  app.enableCors({
    origin: config.corsAllowedOrigins,
    credentials: true,
    exposedHeaders: ['Retry-After'],
  });
  // Unsigned — the refresh token itself is already a signed JWT, so a second signature layer on
  // the cookie wrapper adds nothing. Needed so `POST /auth/refresh` can read the httpOnly
  // refresh-token cookie via `req.cookies` (docs/TO-RESOLVE.md #2); nothing else in this backend
  // reads a cookie server-side — every other authenticated route uses `Authorization: Bearer`.
  app.use(cookieParser());

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Order matters: Nest tries global filters in *reverse* registration order, so registering
  // GlobalExceptionFilter (catches everything) first and PrismaExceptionFilter (catches only
  // Prisma errors) second means Prisma errors are still tried against the more specific filter
  // first, falling through to the generic one only for anything else unhandled.
  app.useGlobalFilters(new GlobalExceptionFilter());
  // Codebase-wide backstop against leaking raw Prisma errors (docs/TO-RESOLVE.md #31) — doesn't
  // replace a local try/catch mapping to a more specific exception, it's the fallback for
  // whatever isn't caught closer to the call site.
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
  await app.listen(config.port);
}
await bootstrap();
