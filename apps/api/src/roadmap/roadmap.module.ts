import { Module } from '@nestjs/common';
import { AiGatewayModule } from '../ai-gateway/index.js';
import { ContentBankModule } from '../content-bank/index.js';
import { ProgressSyncModule } from '../progress-sync/index.js';
import { RoadmapService } from './roadmap.service.js';

/**
 * @description Internal-only — the AI-Guided Study Roadmap. Reads the syllabus from
 * `content-bank/` and mastery from `progress-sync/`; its AI reason text goes through
 * `ai-gateway/` (design rule #6). Redis comes from the global `RedisModule`.
 */
@Module({
  imports: [AiGatewayModule, ContentBankModule, ProgressSyncModule],
  providers: [RoadmapService],
  exports: [RoadmapService],
})
export class RoadmapModule {}
