import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  CONTENT_BANK_IMAGE_MAX_BYTES,
  type AdminDashboardOverview,
  type AdminProfileOverview,
  type BulkContentBankResponse,
  type ContentBankItemDetail,
  type ContentBankListResponse,
  type ImportContentBankItemsResponse,
  type NotificationsOverview,
  type QuestionBankActivityPage,
  type QuestionBankActivitySummary,
  type ReviewPerson,
  type ReviewQueueListResponse,
  type SyllabusTaxonomyDomain,
  type UserManagementListResponse,
  type UpdateContentBankItemStatusResponse,
  type UploadContentBankImageResponse,
  type UserProfileDetail,
} from '@topsprep/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
import { AdminContentBankService } from './admin-content-bank.service.js';
import { AdminNotificationsService } from './admin-notifications.service.js';
import { AdminReviewQueueService } from './admin-review-queue.service.js';
import { AdminService } from './admin.service.js';
import { AdminUserProfileService } from './admin-user-profile.service.js';
import {
  BulkDeleteContentBankItemsDto,
  BulkUpdateContentBankStatusDto,
} from './dto/bulk-content-bank.dto.js';
import { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ImportContentBankItemsDto } from './dto/import-content-bank-items.dto.js';
import { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import { ListUsersDto } from './dto/list-users.dto.js';
import { QuestionBankActivityQueryDto } from './dto/question-bank-activity-query.dto.js';
import { RejectReviewItemDto } from './dto/reject-review-item.dto.js';
import { ReviewQueueQueryDto } from './dto/review-queue-query.dto.js';
import { UpdateAdminProfileDto } from './dto/update-admin-profile.dto.js';
import { UpdateContentBankItemStatusDto } from './dto/update-content-bank-item-status.dto.js';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminNotifications: AdminNotificationsService,
    private readonly adminUserProfile: AdminUserProfileService,
    private readonly adminContentBank: AdminContentBankService,
    private readonly adminReviewQueue: AdminReviewQueueService,
  ) {}

  @Get('status')
  getStatus(): ReturnType<AdminService['getModuleStatus']> {
    return this.adminService.getModuleStatus();
  }

  // Admin reviewers get a trimmed payload: no student sign-ups, growth or sessions.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('dashboard/overview')
  getDashboardOverview(@CurrentUser() user: AuthenticatedUser): Promise<AdminDashboardOverview> {
    return this.adminService.getDashboardOverview(user.role);
  }

  // In-app notifications (header bell) — platform events, refreshed on read at most once a minute.
  // Admin reviewers only get the question-bank ones.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('notifications/overview')
  getNotificationsOverview(@CurrentUser() user: AuthenticatedUser): Promise<NotificationsOverview> {
    return this.adminNotifications.getOverview(user.id, user.role);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('notifications/read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllNotificationsRead(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.adminNotifications.markAllRead(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Patch('notifications/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markNotificationRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.adminNotifications.markRead(user.id, id);
  }

  // Read-only Content Bank routes are open to Admin reviewers too — the Admin panel shows them the
  // Content Bank page. Status changes and deletes below stay Admin-only.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('content-bank/items')
  getContentBankItems(@Query() query: ListContentBankItemsDto): Promise<ContentBankListResponse> {
    return this.adminService.getContentBankItems(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  // Admin reviewers may author too, as a draft or under review — never straight to published.
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('content-bank/items')
  @HttpCode(HttpStatus.CREATED)
  createContentBankItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateContentBankItemDto,
  ): Promise<void> {
    return this.adminContentBank.createItem(dto, user);
  }

  // A context-block image upload (multipart, field name `file`) — forwarded to B2 server-side,
  // never a presigned direct-to-B2 URL (B2's dashboard CORS presets only cover download
  // operations, not browser uploads). Same authoring roles as above: an Admin reviewer may attach
  // an image to their own draft/under-review question too.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('content-bank/images')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: CONTENT_BANK_IMAGE_MAX_BYTES } }))
  uploadContentBankImage(
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<UploadContentBankImageResponse> {
    return this.adminContentBank.uploadImage(file);
  }

  // Content Bank changes below (and the create above) each notify the other admins.
  /** Bulk CSV import: rows are saved one by one, so `failed` lists the rows that didn't make it. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('content-bank/items/import')
  @HttpCode(HttpStatus.CREATED)
  importContentBankItems(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ImportContentBankItemsDto,
  ): Promise<ImportContentBankItemsResponse> {
    return this.adminContentBank.importItems(dto.items, user);
  }

  /** The list's current search and filters as a CSV file (metadata only, no answer keys).
   *  Declared before `items/:id`, or "export" would be read as an id. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('content-bank/items/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="content-bank.csv"')
  exportContentBankItems(@Query() query: ListContentBankItemsDto): Promise<string> {
    return this.adminContentBank.exportCsv(query);
  }

  /** Moves several questions at once; the ones that aren't allowed come back in `failed`. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('content-bank/items/bulk-status')
  @HttpCode(HttpStatus.OK)
  bulkUpdateContentBankStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkUpdateContentBankStatusDto,
  ): Promise<BulkContentBankResponse> {
    return this.adminContentBank.bulkUpdateStatus(dto.ids, dto.status, user.id);
  }

  /** Deletes several questions at once; the ones that aren't allowed come back in `failed`. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('content-bank/items/bulk-delete')
  @HttpCode(HttpStatus.OK)
  bulkDeleteContentBankItems(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkDeleteContentBankItemsDto,
  ): Promise<BulkContentBankResponse> {
    return this.adminContentBank.bulkDelete(dto.ids, user.id);
  }

  /** One question in full, with answer keys and what this admin may do with it. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('content-bank/items/:id')
  getContentBankItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ContentBankItemDetail> {
    return this.adminContentBank.getItem(id, user);
  }

  /** New content for a PUBLISHED question, which stays published. Drafts and questions under
   *  review are edited through `PUT review-queue/:id`. `status` in the body is ignored. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Put('content-bank/items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateContentBankItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateContentBankItemDto,
  ): Promise<void> {
    return this.adminContentBank.updatePublishedItem(id, dto, user.id);
  }

  /** Publishing is gated by role (the Admin reviewer approves) — the id never changes when a
   *  draft is published; it just gains a `QuestionItem` marker on the same `Question` row. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch('content-bank/items/:id/status')
  updateContentBankItemStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContentBankItemStatusDto,
  ): Promise<UpdateContentBankItemStatusResponse> {
    return this.adminContentBank.updateItemStatus(id, dto.status, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Delete('content-bank/items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteContentBankItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.adminContentBank.deleteItem(id, user.id);
  }

  // Review queue — open to Admins and Admin reviewers alike. Who may approve, reject, edit or
  // send a question for review is decided per question (never your own question or own edit),
  // not by role.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('review-queue')
  getReviewQueue(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ReviewQueueQueryDto,
  ): Promise<ReviewQueueListResponse> {
    return this.adminReviewQueue.list(query.view, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('review-queue/:id/approve')
  @HttpCode(HttpStatus.NO_CONTENT)
  approveReviewItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.adminReviewQueue.approve(id, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('review-queue/:id/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  rejectReviewItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectReviewItemDto,
  ): Promise<void> {
    return this.adminReviewQueue.reject(id, dto.reason, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Post('review-queue/:id/submit')
  @HttpCode(HttpStatus.NO_CONTENT)
  submitReviewItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.adminReviewQueue.submit(id, user.id);
  }

  /** New content for a question not yet published. `status` in the body is ignored. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Put('review-queue/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateReviewItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateContentBankItemDto,
  ): Promise<void> {
    return this.adminReviewQueue.update(id, dto, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('question-bank/activity/summary')
  getQuestionBankActivitySummary(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<QuestionBankActivitySummary> {
    return this.adminReviewQueue.getActivitySummary(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('question-bank/activity/people')
  getQuestionBankActivityPeople(@CurrentUser() user: AuthenticatedUser): Promise<ReviewPerson[]> {
    return this.adminReviewQueue.listActivityPeople(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('question-bank/activity')
  getQuestionBankActivity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QuestionBankActivityQueryDto,
  ): Promise<QuestionBankActivityPage> {
    return this.adminReviewQueue.getActivity(query, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('content-bank/taxonomy')
  getSyllabusTaxonomy(): Promise<SyllabusTaxonomyDomain[]> {
    return this.adminService.getSyllabusTaxonomy();
  }

  // The signed-in Admin's or Admin reviewer's own Profile page. Always the caller's own record (`user.id` from the
  // verified JWT) — there is no id parameter to point it at anyone else.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
  @Get('profile')
  getProfile(@CurrentUser() user: AuthenticatedUser): Promise<AdminProfileOverview> {
    return this.adminService.getAdminProfile(user.id);
  }

  // Password changes go through `POST /auth/change-password` (shared with students), since that
  // route already re-issues the session after revoking the old tokens.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'ADMIN_REVIEWER')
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
  @Get('users')
  getUsers(@Query() query: ListUsersDto): Promise<UserManagementListResponse> {
    return this.adminService.getUsers(query);
  }

  // Add User modal. Creates a Student or Admin account; the new account isn't signed in.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  createUser(@Body() dto: CreateUserDto): Promise<void> {
    return this.adminService.createUser(dto);
  }

  // Single User Profile — account info plus the student's answering data, which students agree
  // to at sign-up (see AdminUserProfileService).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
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
  @Post('users/:id/revoke-sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeUserSessions(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.adminService.revokeUserSessions(id);
  }
}
