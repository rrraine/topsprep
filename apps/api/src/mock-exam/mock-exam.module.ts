import { Module } from '@nestjs/common';
import { ContentBankModule } from '../content-bank/index.js';
import { ProgressSyncModule } from '../progress-sync/index.js';
import { MockExamService } from './mock-exam.service.js';

/**
 * @description Internal-only — the Mock Exam (SRS UC-3.3): one open attempt at a time, paper assembly
 * on the official TOPCIT blueprint, autosave, submission grading, and the `MockExamReport`. Items
 * and grading come from `content-bank/`, response recording and mastery from `progress-sync/`.
 * No longer uses `ai-gateway/` — the report has no AI-authored narrative. `student/` owns the
 * routes and withholds all feedback until submission (design rule #5).
 */
@Module({
  imports: [ContentBankModule, ProgressSyncModule],
  providers: [MockExamService],
  exports: [MockExamService],
})
export class MockExamModule {}
