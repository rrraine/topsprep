import { Injectable } from '@nestjs/common';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

@Injectable()
export class ContentBankService {
  getModuleStatus(): ModuleStatus {
    return { module: 'content-bank', ready: true };
  }
}
