import { Controller, Get } from '@nestjs/common';
import { AuthService } from './auth.service.js';

// Auth has its own controller per this module's scaffold ticket, but
// docs/ARCHITECTURE.md marks Student API/Admin API as the only externally-reachable
// layer, with Auth as an internal Shared Service. Open question for the real-login
// ticket: does POST /auth/login stay a direct public route, or get proxied through
// student/admin controllers calling AuthService? Not resolved by this structural scaffold.
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('status')
  getStatus(): ReturnType<AuthService['getModuleStatus']> {
    return this.authService.getModuleStatus();
  }
}
