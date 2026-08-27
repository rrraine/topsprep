import { Injectable } from '@nestjs/common';

interface AdminModuleStatus {
  module: string;
  ready: boolean;
}

@Injectable()
export class AdminService {
  getModuleStatus(): AdminModuleStatus {
    return { module: 'admin', ready: true };
  }
}
