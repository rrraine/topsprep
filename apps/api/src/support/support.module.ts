import { Module } from '@nestjs/common';
import { SupportService } from './support.service.js';

/**
 * @description Store-only support-ticket module (Account Settings' "Report a problem", S14).
 * Internal-only: no controller — `student/` exposes the public write route.
 */
@Module({
  providers: [SupportService],
  exports: [SupportService],
})
export class SupportModule {}
