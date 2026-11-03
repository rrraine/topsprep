import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service.js';
import { MAIL_REQUEST_TIMEOUT_MS, RESEND_API_BASE_URL } from './constants/mail.constant.js';
import { buildEmailVerificationEmail } from './templates/email-verification.template.js';
import { buildPasswordResetEmail } from './templates/password-reset.template.js';

/**
 * @description The only path from this backend to the external email-sending API — mirrors design
 * rule #6's "one choke point per external service" pattern already used for the AI API
 * (`ai-gateway/`) and Judge0 (`execution/`). Provider: Resend, called over its plain REST API
 * (`api.resend.com`) via `fetch`, same as those two modules, rather than pulling in its SDK — one
 * fewer dependency for the one endpoint this needs.
 *
 * Never throws: a missing API key, timeout, or upstream error is logged and swallowed. Callers
 * (`AuthService#requestPasswordReset`) must return the same generic response whether or not the
 * email actually sent — surfacing a send failure to the caller would let a client distinguish
 * "email exists, send failed" from "email doesn't exist," defeating the anti-enumeration point of
 * that generic response.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly fromName: string;

  constructor(appConfig: AppConfigService) {
    this.apiKey = appConfig.resendApiKey;
    this.fromAddress = appConfig.mailFromAddress;
    this.fromName = appConfig.mailFromName;
  }

  /**
   * @description Sends the forgot-password reset-link email.
   * @param to - The account's email address.
   * @param resetLink - Full `${FRONTEND_URL}/reset-password?token=...` URL.
   * @param expiryMinutes - How long the link is valid, surfaced in the email copy.
   */
  async sendPasswordResetEmail(
    to: string,
    resetLink: string,
    expiryMinutes: number,
  ): Promise<void> {
    const { subject, html, text } = buildPasswordResetEmail(resetLink, expiryMinutes);
    await this.send(to, subject, html, text);
  }

  /**
   * @description Sends the email-verification link (docs/ARCHITECTURE.md §9).
   * @param to - The account's email address.
   * @param verifyLink - Full `${FRONTEND_URL}/verify-email?token=...` URL.
   * @param expiryMinutes - How long the link is valid, surfaced in the email copy.
   */
  async sendVerificationEmail(
    to: string,
    verifyLink: string,
    expiryMinutes: number,
  ): Promise<void> {
    const { subject, html, text } = buildEmailVerificationEmail(verifyLink, expiryMinutes);
    await this.send(to, subject, html, text);
  }

  private async send(to: string, subject: string, html: string, text: string): Promise<void> {
    if (!this.apiKey) {
      this.logger.warn('RESEND_API_KEY is not set — skipping email send');
      return;
    }

    try {
      const response = await fetch(`${RESEND_API_BASE_URL}/emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          from: `${this.fromName} <${this.fromAddress}>`,
          to: [to],
          subject,
          html,
          text,
        }),
        signal: AbortSignal.timeout(MAIL_REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        this.logger.error(
          `Resend returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
        );
      }
    } catch (error) {
      this.logger.error(`Failed to send email via Resend: ${(error as Error).message}`);
    }
  }
}
