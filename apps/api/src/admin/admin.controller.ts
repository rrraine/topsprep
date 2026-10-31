import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import type {
  AdminDashboardOverview,
  AdminProfileOverview,
  ContentBankListResponse,
  NotificationsOverview,
  SyllabusTaxonomyDomain,
  UserManagementListResponse,
  UserProfileDetail,
} from '@topsprep/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
import { AdminNotificationsService } from './admin-notifications.service.js';
import { AdminService } from './admin.service.js';
import { AdminUserProfileService } from './admin-user-profile.service.js';
import { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import { ListUsersDto } from './dto/list-users.dto.js';
import { UpdateAdminProfileDto } from './dto/update-admin-profile.dto.js';

@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminNotifications: AdminNotificationsService,
    private readonly adminUserProfile: AdminUserProfileService,
  ) {}

  @ApiOperation({
    summary: 'Admin module status',
    description: 'Public health check for the Admin module.',
    security: [],
  })
  @Get('status')
  getStatus(): ReturnType<AdminService['getModuleStatus']> {
    return this.adminService.getModuleStatus();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Dashboard overview', description: 'Returns `AdminDashboardOverview`.' })
  @Get('dashboard/overview')
  getDashboardOverview(): Promise<AdminDashboardOverview> {
    return this.adminService.getDashboardOverview();
  }

  // In-app notifications (header bell) — platform events, refreshed on read at most once a minute.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'List notifications',
    description:
      'Platform events, refreshed at most once a minute. Returns `NotificationsOverview`.',
  })
  @Get('notifications/overview')
  getNotificationsOverview(@CurrentUser() user: AuthenticatedUser): Promise<NotificationsOverview> {
    return this.adminNotifications.getOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @Post('notifications/read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllNotificationsRead(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.adminNotifications.markAllRead(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Mark one notification as read' })
  @Patch('notifications/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markNotificationRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.adminNotifications.markRead(user.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'List Content Bank items',
    description: 'Filtered and paginated. Returns `ContentBankListResponse`.',
  })
  @Get('content-bank/items')
  getContentBankItems(@Query() query: ListContentBankItemsDto): Promise<ContentBankListResponse> {
    return this.adminService.getContentBankItems(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Create a Content Bank item',
    description:
      'Fill in the content field that matches `type` (`options`/`correctAnswer`, `shortAnswer`, `description` or `performance`).',
  })
  @Post('content-bank/items')
  @HttpCode(HttpStatus.CREATED)
  createContentBankItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateContentBankItemDto,
  ): Promise<void> {
    return this.adminService.createContentBankItem(dto, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Syllabus taxonomy',
    description:
      'Domain → section → subsection → topic → subtopic, for the authoring form. Returns `SyllabusTaxonomyDomain[]`.',
  })
  @Get('content-bank/taxonomy')
  getSyllabusTaxonomy(): Promise<SyllabusTaxonomyDomain[]> {
    return this.adminService.getSyllabusTaxonomy();
  }

  // The signed-in Admin's own Profile page. Always the caller's own record (`user.id` from the
  // verified JWT) — there is no id parameter to point it at anyone else.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Own profile',
    description: 'Always the signed-in admin. Returns `AdminProfileOverview`.',
  })
  @Get('profile')
  getProfile(@CurrentUser() user: AuthenticatedUser): Promise<AdminProfileOverview> {
    return this.adminService.getAdminProfile(user.id);
  }

  // Password changes go through `POST /auth/change-password` (shared with students), since that
  // route already re-issues the session after revoking the old tokens.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Update own profile',
    description: 'Every field is optional. Password changes use `POST /auth/change-password`.',
  })
  @Patch('profile')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAdminProfileDto,
  ): Promise<void> {
    return this.adminService.updateAdminProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'List users',
    description: 'Paginated, with an email search. Returns `UserManagementListResponse`.',
  })
  @Get('users')
  getUsers(@Query() query: ListUsersDto): Promise<UserManagementListResponse> {
    return this.adminService.getUsers(query);
  }

  // Add User modal. Creates a Student or Admin account; the new account isn't signed in.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Create a user',
    description:
      'Creates a Student or Admin account. `studentId`, `yearLevel` and `program` are accepted but not stored yet.',
  })
  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  createUser(@Body() dto: CreateUserDto): Promise<void> {
    return this.adminService.createUser(dto);
  }

  // Single User Profile — account info plus the student's answering data, which students agree
  // to at sign-up (see AdminUserProfileService).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: "One user's profile",
    description: "Account info plus the student's study data. Returns `UserProfileDetail`.",
  })
  @Get('users/:id')
  getUserProfile(@Param('id', ParseUUIDPipe) id: string): Promise<UserProfileDetail> {
    return this.adminUserProfile.getUserProfile(id);
  }

  // Forced session invalidation (docs/ARCHITECTURE.md §9): ends every session the target user
  // holds, on every device, e.g. as the response to a compromised account. RolesGuard checks the
  // caller's role against the JWT JwtAuthGuard already verified — never a client-supplied field
  // (docs/CONVENTIONS.md §4.2). Returns 204; the target can sign in again immediately, only
  // their existing tokens are killed.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: "End all of a user's sessions",
    description:
      'Revokes every token the user holds, on every device. They can sign in again right away.',
  })
  @Post('users/:id/revoke-sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeUserSessions(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.adminService.revokeUserSessions(id);
  }
}
