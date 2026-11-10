import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
  type RejectReviewItemRequest,
} from '@topsprep/types';

/** Body for `POST /admin/review-queue/:id/reject`. Trimmed first, so spaces don't count. */
export class RejectReviewItemDto implements RejectReviewItemRequest {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(REJECTION_REASON_MIN_LENGTH)
  @MaxLength(REJECTION_REASON_MAX_LENGTH)
  reason!: string;
}
