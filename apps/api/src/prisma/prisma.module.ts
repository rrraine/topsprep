import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global so every Shared Services module (auth, content-bank, progress-sync, roadmap,
// review-queue) can inject PrismaService without re-declaring it as a provider.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
