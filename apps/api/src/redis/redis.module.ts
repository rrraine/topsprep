import { Global, Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { RedisService } from './redis.service.js';

/**
 * @description Provides the single shared `RedisService` connection. `@Global()` because Redis
 * is cross-cutting infrastructure (auth revocation now, rate limiting next) — the same rationale
 * as `AppConfigModule` — so consumers don't each have to re-import it.
 */
@Global()
@Module({
  imports: [AppConfigModule],
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
