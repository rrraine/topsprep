import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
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
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
const STATUSES = ['published', 'draft', 'under-review'] as const;

/** Query params for `GET /admin/content-bank/items`, mirroring `CONTENT_BANK_FILTER_GROUPS`
 * (apps/admin) plus pagination. */
export class ListContentBankItemsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsOptional()
  @IsString()
  topic?: string;

  @IsOptional()
  @IsIn(ITEM_TYPES)
  type?: (typeof ITEM_TYPES)[number];

  @IsOptional()
  @IsIn(DIFFICULTIES)
  difficulty?: (typeof DIFFICULTIES)[number];

  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number];
}
