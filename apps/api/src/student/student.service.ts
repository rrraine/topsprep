import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth/index.js';

interface StudentModuleStatus {
  module: string;
  ready: boolean;
  authModuleReachable: boolean;
}

@Injectable()
export class StudentService {
  constructor(private readonly authService: AuthService) {}

  getModuleStatus(): StudentModuleStatus {
    return {
      module: 'student',
      ready: true,
      authModuleReachable: this.authService.getModuleStatus().ready,
    };
  }
}
