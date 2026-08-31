import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/index.js';
import { AdminModule } from './admin/index.js';
import { ContentBankModule } from './content-bank/index.js';
import { PrismaModule } from './prisma/index.js';
import { ProgressSyncModule } from './progress-sync/index.js';
import { RoadmapModule } from './roadmap/index.js';
import { StudentModule } from './student/index.js';

@Module({
  imports: [
    // Also checks the monorepo root .env, since apps/api is run with apps/api as cwd
    // (`pnpm --filter api dev`/`test`) but .env.example documents one shared root file.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    // App-wide baseline; routes needing tighter limits (e.g. /auth/register) override via @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    PrismaModule,
    AuthModule,
    ContentBankModule,
    ProgressSyncModule,
    RoadmapModule,
    StudentModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
