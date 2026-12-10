import { Transform, Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, MaxLength, Max, Min } from 'class-validator';
import {
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_SORT_FIELDS,
  CONTENT_BANK_STATUSES,
  PRACTICAL_KINDS,
  type ContentBankItemType,
  type ContentBankSortField,
  type ContentBankStatus,
  type PracticalKindValue,
} from '@topsprep/types';

/** A query value that may arrive once (`?type=a`) or repeated (`?type=a&type=b`) as a list. */
const toArray = ({ value }: { value: unknown }): unknown =>
  value === undefined || value === '' ? undefined : Array.isArray(value) ? value : [value];

/** Query params for `GET /admin/content-bank/items`, mirroring `CONTENT_BANK_FILTER_GROUPS`
 * (apps/admin) plus pagination, search and sorting. Each filter takes one or several values
 * (repeat the param); values inside one filter are OR-ed, different filters are AND-ed. */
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
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  topic?: string[];

  /** Syllabus Domain ids (`Domain.id`, as in the taxonomy endpoint). */
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  domain?: number[];

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsIn(CONTENT_BANK_ITEM_TYPES, { each: true })
  type?: ContentBankItemType[];

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsIn(CONTENT_BANK_STATUSES, { each: true })
  status?: ContentBankStatus[];

  /** Case-insensitive match on the question text, its topic name, or its id (full or partial). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(CONTENT_BANK_SORT_FIELDS)
  sortBy?: ContentBankSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortDir?: 'asc' | 'desc';

  /** A specific practical kind, or `any` for every practical question. */
  @IsOptional()
  @IsIn([...PRACTICAL_KINDS, 'any'])
  practicalKind?: PracticalKindValue | 'any';
}
