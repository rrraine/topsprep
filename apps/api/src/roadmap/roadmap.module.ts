import { Module } from '@nestjs/common';
import { RoadmapService } from './roadmap.service.js';

@Module({
  providers: [RoadmapService],
  exports: [RoadmapService],
})
export class RoadmapModule {}
