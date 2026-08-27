import { Injectable } from '@nestjs/common';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

@Injectable()
export class AuthService {
  getModuleStatus(): ModuleStatus {
    return { module: 'auth', ready: true };
  }
}
