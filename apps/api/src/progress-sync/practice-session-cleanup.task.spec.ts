import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PracticeSessionCleanupTask } from './practice-session-cleanup.task.js';
import { ProgressSyncService } from './progress-sync.service.js';

describe('PracticeSessionCleanupTask', () => {
  let task: PracticeSessionCleanupTask;
  let progressSync: { sweepAbandonedSessions: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    progressSync = { sweepAbandonedSessions: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PracticeSessionCleanupTask,
        { provide: ProgressSyncService, useValue: progressSync },
      ],
    }).compile();

    task = module.get(PracticeSessionCleanupTask);
  });

  it('delegates to ProgressSyncService.sweepAbandonedSessions', async () => {
    progressSync.sweepAbandonedSessions.mockResolvedValue(2);

    await task.sweep();

    expect(progressSync.sweepAbandonedSessions).toHaveBeenCalledOnce();
  });
});
