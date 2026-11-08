import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import type { ImportContentBankItemsRequest } from '@topsprep/types';
import { CreateContentBankItemDto } from './create-content-bank-item.dto.js';

/** Largest CSV import accepted in one request. */
export const CONTENT_BANK_IMPORT_MAX_ROWS = 500;

export class ImportContentBankItemsDto implements ImportContentBankItemsRequest {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CONTENT_BANK_IMPORT_MAX_ROWS)
  @ValidateNested({ each: true })
  @Type(() => CreateContentBankItemDto)
  items!: CreateContentBankItemDto[];
}
