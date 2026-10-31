import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';
import { PrismaExceptionFilter } from './common/filters/index.js';
import { setupSwagger } from './common/swagger/index.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(AppConfigService);

  // Behind a reverse proxy (Caddy in prod, infra/docker-compose.prod.yml), trust its
  // X-Forwarded-For so `req.ip` — and therefore every per-IP rate limit — is the real client
  // rather than the proxy. Without this, all users would share one per-IP throttle bucket.
  if (config.trustProxyHops > 0) {
    app.set('trust proxy', config.trustProxyHops);
  }

  // Auth API's CORS policy is locked to known client origins only — never wildcarded
  // (CONVENTIONS.md §4.8, ARCHITECTURE.md §9). `credentials: true` is required for the
  // refresh-token cookie to be sent cross-origin from the Student/Admin clients.
  app.enableCors({ origin: config.corsAllowedOrigins, credentials: true });
  // Unsigned — the refresh token itself is already a signed JWT, so a second signature layer on
  // the cookie wrapper adds nothing. Needed so `POST /auth/refresh` can read the httpOnly
  // refresh-token cookie via `req.cookies` (docs/TO-RESOLVE.md #2); nothing else in this backend
  // reads a cookie server-side — every other authenticated route uses `Authorization: Bearer`.
  app.use(cookieParser());

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Codebase-wide backstop against leaking raw Prisma errors (docs/TO-RESOLVE.md #31) — doesn't
  // replace a local try/catch mapping to a more specific exception, it's the fallback for
  // whatever isn't caught closer to the call site.
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
  // After the global prefix, so the documented paths carry `/api/v1`. Never in production: the
  // docs map the whole public /auth/* surface (CLAUDE.md rule 7).
  if (!config.isProduction) {
    setupSwagger(app);
  }
  await app.listen(config.port);
}
await bootstrap();
