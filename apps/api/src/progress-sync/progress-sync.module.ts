import { Module } from '@nestjs/common';
import { PracticeSessionCleanupTask } from './practice-session-cleanup.task.js';
import { ProgressSyncService } from './progress-sync.service.js';

@Module({
  providers: [ProgressSyncService, PracticeSessionCleanupTask],
  exports: [ProgressSyncService],
})
export class ProgressSyncModule {}
