import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { UserAwareThrottlerGuard } from './common/guards/index.js';
import { AppController } from './app.controller.js';
import { AppConfigModule, AppConfigService } from './config/index.js';
import { RedisModule, ThrottlerStorageRedisService } from './redis/index.js';
import { AiGatewayModule } from './ai-gateway/index.js';
import { AuthModule } from './auth/index.js';
import { AdminModule } from './admin/index.js';
import { ContentBankModule } from './content-bank/index.js';
import { ExecutionModule } from './execution/index.js';
import { PrismaModule } from './prisma/index.js';
import { ProgressSyncModule } from './progress-sync/index.js';
import { RoadmapModule } from './roadmap/index.js';
import { StudentModule } from './student/index.js';

@Module({
  imports: [
    AppConfigModule,
    // Powers @Cron-decorated providers (e.g. PracticeSessionCleanupTask) — in-process scheduling,
    // no external cron/queue infra needed at this team's pilot scale.
    ScheduleModule.forRoot(),
    // Global — the single shared Redis connection and the ThrottlerStorage built on it (JWT
    // revocation list, rate-limit counters). Imported before ThrottlerModule so the latter can
    // inject ThrottlerStorageRedisService below.
    RedisModule,
    // App-wide baseline, Redis-backed; routes needing tighter limits (e.g. /auth/register)
    // override via @Throttle. `skipIf` disables rate limiting under NODE_ENV=test only — an e2e
    // run fires dozens of /auth/* requests from one IP in a couple of seconds and would otherwise
    // trip the per-IP caps mid-suite. Dev and prod are unaffected. Per-account limiting on
    // /auth/register and /auth/login is a separate dimension — see AccountLoginThrottleGuard.
    ThrottlerModule.forRootAsync({
      imports: [AppConfigModule, RedisModule],
      inject: [AppConfigService, ThrottlerStorageRedisService],
      useFactory: (config: AppConfigService, storage: ThrottlerStorageRedisService) => ({
        // Per account when signed in, per IP otherwise (see UserAwareThrottlerGuard) — so a whole
        // class sharing one campus IP doesn't share one bucket.
        throttlers: [{ ttl: 60_000, limit: 120 }],
        storage,
        skipIf: () => config.isTest,
      }),
    }),
    // Only provides JwtService (signature checks) to UserAwareThrottlerGuard; the secret is
    // passed per call, and tokens are issued by AuthModule's own JwtModule.
    JwtModule.register({}),
    PrismaModule,
    AiGatewayModule,
    AuthModule,
    ContentBankModule,
    ExecutionModule,
    ProgressSyncModule,
    RoadmapModule,
    StudentModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: UserAwareThrottlerGuard }],
})
export class AppModule {}
