import { Module } from '@nestjs/common';
import { ProgressSyncService } from './progress-sync.service.js';

@Module({
  providers: [ProgressSyncService],
  exports: [ProgressSyncService],
})
export class ProgressSyncModule {}
