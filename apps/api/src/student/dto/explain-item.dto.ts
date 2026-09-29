import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { ContentBankItemType } from '@topsprep/types';

// `satisfies` catches a typo/stale value here; it can't catch a *missing* one if
// ContentBankItemType grows a new member — keep this in sync by hand when it does.
const ITEM_TYPES = [
  'multiple-choice',
  'short-answer',
  'description',
  'coding',
  'diagramming',
] as const satisfies readonly ContentBankItemType[];

/**
 * Payload for `POST /student/practice/explain-item`. This is a demo/stepping-stone endpoint —
 * the real flow will resolve the item from the Content Bank by id rather than trusting the
 * question/correct-answer text the client sends (same caveat as `RunCodeDto`).
 */
export class ExplainItemDto {
  @IsString()
  @MaxLength(120)
  itemId!: string;

  @IsIn(ITEM_TYPES)
  itemType!: ContentBankItemType;

  @IsString()
  @MaxLength(4_000)
  question!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  correctAnswer?: string;

  @IsString()
  @MaxLength(4_000)
  studentAnswer!: string;
}
