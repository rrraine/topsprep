import { Global, Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { RedisService } from './redis.service.js';
import { ThrottlerStorageRedisService } from './throttler-storage-redis.service.js';

/**
 * @description Provides the single shared `RedisService` connection and the `ThrottlerStorage`
 * built on it. `@Global()` because Redis is cross-cutting infrastructure (auth revocation, rate
 * limiting) — the same rationale as `AppConfigModule` — so consumers don't each have to
 * re-import it.
 */
@Global()
@Module({
  imports: [AppConfigModule],
  providers: [RedisService, ThrottlerStorageRedisService],
  exports: [RedisService, ThrottlerStorageRedisService],
})
export class RedisModule {}
