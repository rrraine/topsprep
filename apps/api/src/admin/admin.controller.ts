import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type {
  AdminDashboardOverview,
  ContentBankListResponse,
  UserManagementListResponse,
} from '@topsprep/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/index.js';
import { AdminService } from './admin.service.js';
import { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import { ListUsersDto } from './dto/list-users.dto.js';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('status')
  getStatus(): ReturnType<AdminService['getModuleStatus']> {
    return this.adminService.getModuleStatus();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('dashboard/overview')
  getDashboardOverview(): Promise<AdminDashboardOverview> {
    return this.adminService.getDashboardOverview();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('content-bank/items')
  getContentBankItems(@Query() query: ListContentBankItemsDto): Promise<ContentBankListResponse> {
    return this.adminService.getContentBankItems(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('users')
  getUsers(@Query() query: ListUsersDto): Promise<UserManagementListResponse> {
    return this.adminService.getUsers(query);
  }
}
