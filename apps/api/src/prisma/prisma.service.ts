import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, PrismaPg } from '@topsprep/db';
import { AppConfigService } from '../config/app-config.service.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(appConfig: AppConfigService) {
    super({
      adapter: new PrismaPg({
        connectionString: appConfig.databaseUrl,
        // Explicit pool limits (the driver's defaults are 10 connections and *no* wait limit).
        // `max` caps connections per instance. `connectionTimeoutMillis` makes a request fail in
        // 10s with a clear error when the pool is exhausted instead of hanging forever, and
        // `idleTimeoutMillis` returns unused connections so a quiet instance doesn't hog Neon's.
        max: appConfig.databasePoolMax,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 30_000,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
