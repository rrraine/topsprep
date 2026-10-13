import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import {
  CONTENT_BANK_DIFFICULTIES,
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_STATUSES,
  type ContentBankDifficulty,
  type ContentBankItemType,
  type ContentBankStatus,
} from '@topsprep/types';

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
  @IsIn(CONTENT_BANK_ITEM_TYPES)
  type?: ContentBankItemType;

  @IsOptional()
  @IsIn(CONTENT_BANK_DIFFICULTIES)
  difficulty?: ContentBankDifficulty;

  @IsOptional()
  @IsIn(CONTENT_BANK_STATUSES)
  status?: ContentBankStatus;
}
