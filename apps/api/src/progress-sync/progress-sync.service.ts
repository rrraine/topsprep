import { Injectable } from '@nestjs/common';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

@Injectable()
export class ProgressSyncService {
  getModuleStatus(): ModuleStatus {
    return { module: 'progress-sync', ready: true };
  }
}
