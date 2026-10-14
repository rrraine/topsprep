import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Ahead-of-time routing a client may ask for in one call — enough to prefetch, small enough
 *  that routing stays responsive to the mastery updates each answer makes. */
const MAX_ITEMS_PER_CALL = 10;
/** Served-but-unanswered ids a client may hold — bounds the exclusion list. */
const MAX_SERVED_ITEM_IDS = 100;

/** Payload for `POST /student/practice/sessions/:id/next-items`. */
export class NextPracticeItemsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ITEMS_PER_CALL)
  count!: number;

  /** Items the client already holds but hasn't answered — routed around like answered ones. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_SERVED_ITEM_IDS)
  @IsUUID('all', { each: true })
  servedItemIds?: string[];
}
