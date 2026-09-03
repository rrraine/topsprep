import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

const ITEM_TYPES = ['multiple-choice', 'coding', 'short-answer', 'diagramming'] as const;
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
