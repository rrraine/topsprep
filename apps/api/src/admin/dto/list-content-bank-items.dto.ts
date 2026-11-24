import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import {
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_STATUSES,
  PRACTICAL_KINDS,
  type ContentBankItemType,
  type ContentBankStatus,
  type PracticalKindValue,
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
  @IsIn(CONTENT_BANK_STATUSES)
  status?: ContentBankStatus;

  /** A specific practical kind, or `any` for every practical question. */
  @IsOptional()
  @IsIn([...PRACTICAL_KINDS, 'any'])
  practicalKind?: PracticalKindValue | 'any';
}
