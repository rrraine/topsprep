import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/index.js';
import { ContentBankModule } from '../content-bank/index.js';
import { MockExamModule } from '../mock-exam/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { ProgressSyncModule } from '../progress-sync/index.js';
import { ReviewQueueModule } from '../review-queue/index.js';
import { RoadmapModule } from '../roadmap/index.js';
import { StorageModule } from '../storage/index.js';
import { AdminContentBankService } from './admin-content-bank.service.js';
import { AdminController } from './admin.controller.js';
import { AdminNotificationsService } from './admin-notifications.service.js';
import { AdminReviewQueueService } from './admin-review-queue.service.js';
import { AdminUserProfileService } from './admin-user-profile.service.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [
    AuthModule,
    ContentBankModule,
    MockExamModule,
    NotificationsModule,
    ProgressSyncModule,
    ReviewQueueModule,
    RoadmapModule,
    StorageModule,
  ],
  controllers: [AdminController],
  providers: [
    AdminService,
    AdminContentBankService,
    AdminNotificationsService,
    AdminReviewQueueService,
    AdminUserProfileService,
  ],
  exports: [AdminService],
})
export class AdminModule {}
