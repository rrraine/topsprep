import { IsIn } from 'class-validator';
import {
  CONTENT_BANK_STATUSES,
  type ContentBankStatus,
  type UpdateContentBankItemStatusRequest,
} from '@topsprep/types';

export class UpdateContentBankItemStatusDto implements UpdateContentBankItemStatusRequest {
  @IsIn(CONTENT_BANK_STATUSES)
  status!: ContentBankStatus;
}
