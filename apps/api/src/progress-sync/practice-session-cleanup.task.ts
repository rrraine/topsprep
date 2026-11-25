import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ProgressSyncService } from './progress-sync.service.js';

/**
 * @description Runs `ProgressSyncService.sweepAbandonedSessions` hourly — the real scheduled job
 * that replaces the old per-`startSession` lazy sweep (see `docs/TO-RESOLVE.md` #24). Hourly is
 * frequent enough that a stale session never sits around for much longer than
 * `STALE_SESSION_HOURS` past its own staleness threshold, without needing finer-grained scheduling
 * for a pilot-scale cohort.
 */
@Injectable()
export class PracticeSessionCleanupTask {
  private readonly logger = new Logger(PracticeSessionCleanupTask.name);

  constructor(private readonly progressSync: ProgressSyncService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async sweep(): Promise<void> {
    const count = await this.progressSync.sweepAbandonedSessions();
    if (count > 0) {
      this.logger.log(
        `Cleaned up ${count} stale practice session(s) (abandoned, or submitted if a timed simulation)`,
      );
    }
  }
}
