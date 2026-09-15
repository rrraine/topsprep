import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { MailService } from './mail.service.js';

/**
 * @description Internal-only — no controller. The sole path through which the app sends email
 * (design rule #6's external-service choke-point pattern, extended to Resend). `auth/` calls
 * `MailService#sendPasswordResetEmail` for the forgot-password flow.
 */
@Module({
  imports: [AppConfigModule],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
