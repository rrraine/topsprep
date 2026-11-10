import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/index.js';
import { ContentBankModule } from '../content-bank/index.js';
import { ReviewQueueService } from './review-queue.service.js';

/**
 * @description Owns the approval workflow (`question_drafts`' review fields) and the question
 * bank's activity history (`question_activities`). Internal-only: no controller — `admin/`
 * exposes the Review queue routes.
 */
@Module({
  imports: [AuthModule, ContentBankModule],
  providers: [ReviewQueueService],
  exports: [ReviewQueueService],
})
export class ReviewQueueModule {}
