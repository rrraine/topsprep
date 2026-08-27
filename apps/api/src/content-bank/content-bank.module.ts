import { Module } from '@nestjs/common';
import { ContentBankService } from './content-bank.service.js';

@Module({
  providers: [ContentBankService],
  exports: [ContentBankService],
})
export class ContentBankModule {}
