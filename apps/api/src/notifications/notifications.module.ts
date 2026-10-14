import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';

/**
 * @description Internal-only — in-app notifications for students and admins (the header bell).
 * Owns the `notifications` table and the notification rules; `student/` and `admin/` gather the
 * signals from the modules that own them and expose the routes. Prisma and Redis come from their
 * global modules.
 */
@Module({
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
