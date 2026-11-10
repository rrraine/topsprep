import { IsIn } from 'class-validator';
import type { ReviewQueueView } from '@topsprep/types';

const REVIEW_QUEUE_VIEWS: ReviewQueueView[] = ['to-review', 'mine', 'rejected'];

/** Query params for `GET /admin/review-queue`. */
export class ReviewQueueQueryDto {
  @IsIn(REVIEW_QUEUE_VIEWS)
  view!: ReviewQueueView;
}
