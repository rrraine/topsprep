import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';

/** Bounds the viewed-items list the same way `NextPracticeItemsDto` bounds its served-ids list. */
const MAX_VIEWED_ITEM_IDS = 200;

/** Payload for `POST /student/practice/sessions/:id/complete`. */
export class CompletePracticeSessionDto {
  /** Items that actually became the current question at least once this session — excludes
   *  anything only prefetched into lookahead and never opened. Drives the Results page's
   *  max-points total (`ProgressSyncService.completeSession`). */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_VIEWED_ITEM_IDS)
  @IsUUID('all', { each: true })
  viewedItemIds?: string[];
}
