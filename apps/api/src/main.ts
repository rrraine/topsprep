import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(AppConfigService);

  // Auth API's CORS policy is locked to known client origins only — never wildcarded
  // (CONVENTIONS.md §4.8, ARCHITECTURE.md §9). `credentials: true` is required for the
  // refresh-token cookie to be sent cross-origin from the Student/Admin clients.
  app.enableCors({ origin: config.corsAllowedOrigins, credentials: true });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
  await app.listen(config.port);
}
await bootstrap();
