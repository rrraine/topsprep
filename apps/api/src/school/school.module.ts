import { Module } from '@nestjs/common';
import { SchoolService } from './school.service.js';

/**
 * @description Owns the `schools` table (admin-curated school listing). Internal-only: no
 * controller — `student/` exposes the onboarding suggest route, `auth/` resolves profile updates
 * through this service.
 */
@Module({
  providers: [SchoolService],
  exports: [SchoolService],
})
export class SchoolModule {}
