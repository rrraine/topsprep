import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsUUID } from 'class-validator';
import {
  CONTENT_BANK_BULK_MAX_IDS,
  CONTENT_BANK_STATUSES,
  type BulkDeleteContentBankItemsRequest,
  type BulkUpdateContentBankStatusRequest,
  type ContentBankStatus,
} from '@topsprep/types';

export class BulkDeleteContentBankItemsDto implements BulkDeleteContentBankItemsRequest {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CONTENT_BANK_BULK_MAX_IDS)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[];
}

export class BulkUpdateContentBankStatusDto
  extends BulkDeleteContentBankItemsDto
  implements BulkUpdateContentBankStatusRequest
{
  @IsIn(CONTENT_BANK_STATUSES)
  status!: ContentBankStatus;
}
