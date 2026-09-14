import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { ContentBankItemType } from '@topsprep/types';

const ITEM_TYPES = ['multiple-choice', 'coding', 'short-answer', 'diagramming'] as const;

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
