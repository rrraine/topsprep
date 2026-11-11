import { Module } from '@nestjs/common';
import { ContentBankModule } from '../content-bank/index.js';
import { ProgressSyncModule } from '../progress-sync/index.js';
import { ProgressInsightsService } from './progress-insights.service.js';
import { RoadmapService } from './roadmap.service.js';

/**
 * @description Internal-only — the AI-Guided Study Roadmap. Reads the syllabus from
 * `content-bank/` and mastery from `progress-sync/`. Fully deterministic — no `ai-gateway/` or
 * Redis dependency (dropped; see `RoadmapService`'s doc comment).
 */
@Module({
  imports: [ContentBankModule, ProgressSyncModule],
  providers: [RoadmapService, ProgressInsightsService],
  exports: [RoadmapService, ProgressInsightsService],
})
export class RoadmapModule {}
