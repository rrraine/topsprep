import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service.js';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('status')
  getStatus(): ReturnType<AdminService['getModuleStatus']> {
    return this.adminService.getModuleStatus();
  }
}
