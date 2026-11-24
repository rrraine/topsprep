import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma, Role, userSafeSelect, type User } from '@topsprep/db';
import type { AuthSession } from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import { MailService } from '../mail/index.js';
import { SchoolService } from '../school/index.js';
import { BCRYPT_SALT_ROUNDS, DUMMY_BCRYPT_HASH } from './constants/auth.constant.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { SetPasswordDto } from './dto/set-password.dto.js';
import type { DeleteAccountDto } from './dto/delete-account.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import { AppConfigService } from '../config/app-config.service.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user.interface.js';
import type { GoogleProfile } from './interfaces/google-profile.interface.js';
import { EmailVerificationService } from './email-verification.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { TokenRevocationService, tokenIssuedAtMs } from './token-revocation.service.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

interface IssuedSession extends AuthSession {
  refreshToken: string;
  /** The session's "remember me" choice — decides whether the refresh cookie persists. */
  remember: boolean;
}

interface RefreshTokenPayload {
  sub: string;
  /** Unique token id — the revocation-list handle `issueSession` mints per token. */
  jti: string;
  /** Same defense-in-depth check as `JwtStrategy`'s `AccessTokenPayload.type`: rejects an access
   * token presented here, and a pre-this-claim token, the same way a missing `jti` is rejected. */
  type?: 'access' | 'refresh';
  /** Session-chain id, carried over on rotation. Absent on pre-this-claim tokens — a new one is
   * minted for them on their next rotation. */
  sid?: string;
  /** Millisecond-precision issue time (see `TokenRevocationService#isUserSessionRevoked`). */
  iatMs?: number;
  /** "Remember me" choice, carried over on rotation. Absent on older tokens (= remembered). */
  remember?: boolean;
  /** Standard claims `jsonwebtoken` stamps automatically, epoch seconds. */
  iat: number;
  exp: number;
}

interface IssueSessionOptions {
  /** Continue an existing session chain (refresh rotation) instead of starting a new one. */
  sid?: string;
  /** A per-user revocation cutoff (epoch ms) just written — the new tokens are stamped strictly
   * after it, so they can't be caught by it even if minted within the same millisecond. */
  issuedAfterMs?: number;
  /** "Remember me": `false` makes the session end when the browser closes. Defaults to `true`. */
  remember?: boolean;
}

type SafeUserRecord = Prisma.UserGetPayload<{ select: typeof userSafeSelect }>;

interface ListStudentsQuery {
  page: number;
  pageSize: number;
  search?: string;
}

interface ListStudentsResult {
  users: SafeUserRecord[];
  total: number;
}

interface StudentStats {
  totalUsers: number;
  /** Always 0 — there's no last-active tracking yet (no `PracticeSession` table; see
   * DATA-MODEL.md D4). Kept explicit rather than omitted, matching `UserManagementStats`'s
   * required shape. */
  activeLast48h: number;
}

interface MonthlyRegistrationCount {
  monthStart: Date;
  count: number;
}

/** "First Last", or the email when both names are blank. */
function displayName(user: { firstName: string; lastName: string; email: string }): string {
  return [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly appConfig: AppConfigService,
    private readonly tokenRevocation: TokenRevocationService,
    private readonly passwordReset: PasswordResetService,
    private readonly emailVerification: EmailVerificationService,
    private readonly mail: MailService,
    private readonly schoolService: SchoolService,
  ) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'auth', ready: true };
  }

  /**
   * @description Fetches the safe profile for an already-authenticated user (e.g. from a JWT's
   * `sub`), for endpoints that only have a user id and need the full safe-user shape. Never
   * returns `password` (see `userSafeSelect`).
   * @param id - The user's id.
   */
  async findSafeUserById(id: string): Promise<SafeUserRecord> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSafeSelect });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /**
   * @description Records that the student accepted the Terms & Conditions, on their account (not
   * their device). Stamps `termsAcceptedAt` once — a repeat call leaves the original timestamp
   * alone, so it is safe to retry.
   * @param id - The student's user id.
   */
  async acceptTerms(id: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id, termsAcceptedAt: null },
      data: { termsAcceptedAt: new Date() },
    });
  }

  /**
   * @description Persists the onboarding exam-date/goal-level pick (and any later edit to it)
   * onto `User`. `targetExamDate: null` records "haven't decided yet" — distinct from omitting
   * the field, which leaves the existing value untouched.
   */
  async updateStudentExamGoal(
    id: string,
    data: { targetExamDate?: Date | null; goalCompetencyLevel?: number },
  ): Promise<SafeUserRecord> {
    const { targetExamDate, ...rest } = data;
    const examDateColumns =
      targetExamDate !== undefined ? await this.resolveExamDateColumns(targetExamDate) : {};
    return this.prisma.user.update({
      where: { id },
      data: { ...rest, ...examDateColumns },
      select: userSafeSelect,
    });
  }

  /**
   * @description Persists the Study Plan "My plan" card's edit onto `User` — study days, session
   * length, and (same column `updateStudentExamGoal` writes) the exam date.
   */
  async updateStudentStudyPlan(
    id: string,
    data: { studyDays?: boolean[]; sessionLengthMinutes?: number; targetExamDate?: Date | null },
  ): Promise<SafeUserRecord> {
    const { targetExamDate, ...rest } = data;
    const examDateColumns =
      targetExamDate !== undefined ? await this.resolveExamDateColumns(targetExamDate) : {};
    return this.prisma.user.update({
      where: { id },
      data: {
        ...rest,
        ...examDateColumns,
        // Saving days or session length counts as "set up"; an exam-date-only edit doesn't.
        ...(rest.studyDays !== undefined || rest.sessionLengthMinutes !== undefined
          ? { studyPlanConfiguredAt: new Date() }
          : {}),
      },
      select: userSafeSelect,
    });
  }

  /**
   * @description Captures the dashboard "Up next" card's frozen first-suggested topic — the
   * Study Roadmap's #1 priority the first time it's ever computed for this student. A no-op once
   * already set: the `where` clause (not a read-then-write) makes this atomic against a
   * concurrent request racing the same first-load capture.
   */
  async setFirstSuggestedTopicIfUnset(id: string, topicId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id, firstSuggestedTopicId: null },
      data: { firstSuggestedTopicId: topicId },
    });
  }

  /**
   * @description Routes a picked exam date onto the right `User` column: `targetExamDate` (the
   * `ExamDate` FK) when the date matches an admin-curated registration window, otherwise the
   * free-form `customTargetExamDate` fallback — never both, satisfying the `users` table's
   * mutual-exclusivity CHECK constraint. A date that used to be official but was removed from
   * `ExamDate` falls back to `customTargetExamDate` rather than failing the FK.
   */
  private async resolveExamDateColumns(
    date: Date | null,
  ): Promise<{ targetExamDate: Date | null; customTargetExamDate: Date | null }> {
    if (!date) return { targetExamDate: null, customTargetExamDate: null };
    const officialMatch = await this.prisma.examDate.findUnique({ where: { date } });
    return officialMatch
      ? { targetExamDate: date, customTargetExamDate: null }
      : { targetExamDate: null, customTargetExamDate: date };
  }

  /**
   * @description Updates the Personal Information fields this schema actually backs
   * (docs/TO-RESOLVE.md #14) — `firstName`/`lastName`/`email`, plus `schoolId`/`region`. Student
   * ID/Course/Year & Section have no backend field and stay local-only on the frontend. Every
   * field is independently optional, same "omitted means untouched" convention as
   * `updateStudentExamGoal`. `schoolId`/`schoolName` are mutually exclusive — `schoolId` is a pick
   * from the suggest list, `schoolName` is manual/fallback entry resolved via
   * `SchoolService.resolveForUser` (exact-canonical reuse, else a new `PENDING` row); either
   * `null` clears `schoolId` directly, no service call needed. No session rotation needed — the
   * JWT payload only carries `sub`/`role`, never email or name, so nothing issued before this call
   * becomes stale.
   * @param id - The authenticated user's id.
   * @param dto - Validated `UpdateProfileDto`.
   */
  async updateProfile(id: string, dto: UpdateProfileDto): Promise<SafeUserRecord> {
    if (dto.schoolId !== undefined && dto.schoolName !== undefined) {
      throw new BadRequestException('schoolId and schoolName cannot both be set');
    }

    const schoolId = await this.resolveProfileSchoolId(dto);

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          schoolId,
          region: dto.region,
        },
        select: userSafeSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  /** `undefined` leaves `schoolId` untouched; `null` (on either field) clears it; a non-blank
   *  `schoolId`/`schoolName` resolves through `SchoolService`. */
  private async resolveProfileSchoolId(dto: UpdateProfileDto): Promise<string | null | undefined> {
    if (dto.schoolId === null || dto.schoolName === null) return null;
    if (dto.schoolId !== undefined) {
      return this.schoolService.resolveForUser({ schoolId: dto.schoolId });
    }
    if (dto.schoolName !== undefined) {
      // A blank string clears it too, same as `null` — avoids creating an empty PENDING row.
      return dto.schoolName.trim()
        ? this.schoolService.resolveForUser({ schoolName: dto.schoolName })
        : null;
    }
    return undefined;
  }

  /**
   * @description Verifies the current password, hashes and stores the new one, then rotates every
   * session (docs/TO-RESOLVE.md #14's "token/session handling after a successful password change"
   * — a password change is exactly the moment a stolen/leaked access or refresh token needs to
   * stop working, on every device). `revokeAllSessionsForUser` records "now" (epoch ms) as a
   * cutoff; the fresh session minted right after is stamped strictly after that cutoff
   * (`issuedAfterMs`), so it comes through unaffected while every *other* token issued before
   * this call is dead.
   * @param id - The authenticated user's id.
   * @param dto - Validated `ChangePasswordDto`.
   */
  async changePassword(
    id: string,
    dto: ChangePasswordDto,
    remember = true,
  ): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    if (!user) {
      throw new UnauthorizedException('Account no longer exists; sign in again');
    }
    if (!user.passwordHash) {
      throw new BadRequestException(
        'This account signed in with Google and has no password to change',
      );
    }

    const currentPasswordMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentPasswordMatches) {
      // 400, not 401: the request *is* authenticated (JwtAuthGuard passed) — the form input is
      // wrong. Clients treat a 401 here as "session expired" and sign the user out, so a wrong
      // current password must never look like one.
      throw new BadRequestException('Current password is incorrect');
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    const updated = await this.prisma.user.update({
      where: { id },
      data: { passwordHash: newPasswordHash },
      select: userSafeSelect,
    });

    const cutoffMs = await this.tokenRevocation.revokeAllSessionsForUser(id);
    return this.issueSession(updated, { issuedAfterMs: cutoffMs, remember });
  }

  /**
   * @description Whether this account can sign in with email + password. `false` for a
   * Google-only account, which has to use the Google button until it sets one.
   * @param id - The authenticated user's id.
   */
  async hasPassword(id: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    return Boolean(user?.passwordHash);
  }

  /**
   * @description Lets a Google-only account add its first password so it can also sign in with
   * email + password. No current password to check — there is none, and the request is already
   * authenticated by a live session. Refused once a password exists (use `changePassword`, which
   * verifies the old one), so this can never be used to overwrite someone's password with just a
   * stolen access token. The `passwordHash: null` condition sits in the `update`'s `where`, so two
   * concurrent calls can't both win. Rotates every session, same as `changePassword`.
   * @param id - The authenticated user's id.
   * @param dto - Validated `SetPasswordDto`.
   */
  async setPassword(id: string, dto: SetPasswordDto, remember = true): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    if (!user) {
      throw new UnauthorizedException('Account no longer exists; sign in again');
    }
    const alreadyHasPassword = new BadRequestException(
      'This account already has a password; use change password instead',
    );
    if (user.passwordHash) throw alreadyHasPassword;

    const newPasswordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    let updated: SafeUserRecord;
    try {
      updated = await this.prisma.user.update({
        where: { id, passwordHash: null },
        data: { passwordHash: newPasswordHash },
        select: userSafeSelect,
      });
    } catch (error) {
      // P2025: no row matched — a concurrent call set the password between our read and write.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw alreadyHasPassword;
      }
      throw error;
    }

    const cutoffMs = await this.tokenRevocation.revokeAllSessionsForUser(id);
    return this.issueSession(updated, { issuedAfterMs: cutoffMs, remember });
  }

  /**
   * @description Account Settings' "Delete account" (S14) — soft-delete/anonymize, not a hard
   * `DELETE`: `PracticeSession`/`ItemResponse` are `onDelete: Restrict` from `User` by design
   * ("a user with history can't be deleted out from under it"), so a real row delete would always
   * fail once a student has any session/response history, which is most students. Instead this
   * scrubs `email`/`firstName`/`lastName`/`passwordHash`/`googleId` and stamps `deletedAt`; every
   * session/response row stays intact for aggregate integrity, and `login()` rejects any row with
   * `deletedAt` set. Revokes every session, same as `changePassword` — this is at least as
   * sensitive.
   *
   * A password account must confirm `currentPassword`, mirroring `changePassword`'s guard
   * (same 400-not-401 reasoning). A Google-only account has no password to verify and no
   * lightweight way to re-prove a live Google session here, so it skips that check — the already
   * -valid `JwtAuthGuard`-checked access token is the only proof of identity available for that
   * case. Documented trade-off, not an oversight; revisit if a real re-auth mechanism exists.
   */
  async deleteAccount(id: string, dto: DeleteAccountDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    if (!user) {
      throw new UnauthorizedException('Account no longer exists; sign in again');
    }

    if (user.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('currentPassword is required');
      }
      const currentPasswordMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
      if (!currentPasswordMatches) {
        throw new BadRequestException('Current password is incorrect');
      }
    }

    await this.prisma.user.update({
      where: { id },
      data: {
        email: `deleted-${id}@deleted.topsprep.invalid`,
        // firstName/lastName are NOT NULL — scrubbed to a fixed placeholder, not null.
        firstName: '[deleted]',
        lastName: '[deleted]',
        passwordHash: null,
        googleId: null,
        softDeletedAt: new Date(),
      },
    });
    await this.tokenRevocation.revokeAllSessionsForUser(id);
  }

  /**
   * @description Starts the forgot-password flow (flow: forgot password → login, not forgot
   * password → auto sign-in). If `email` matches an account that has a password set (i.e. not
   * Google-only), mints a single-use reset token (`PasswordResetService`) and emails a reset link.
   *
   * Resolves as soon as the initial lookup is done, for *both* branches — the token mint + email
   * send for a matched account happen after this method has already returned (`sendResetEmail`,
   * deliberately not awaited). Awaiting them here would make a known-email request measurably
   * slower than an unknown-email one (two extra Redis round trips plus a real outbound HTTPS call
   * to Resend), which is a far larger, easily-measurable timing signal than the one `login()`
   * already guards against with its dummy-hash bcrypt compare — defeating the anti-enumeration
   * point of this method returning the same generic response either way. The controller doesn't
   * wait on this method for anything beyond that generic response.
   * @param email - The email address submitted on the "forgot password" form.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      return;
    }

    void this.sendResetEmail(user.id, user.email, user.role);
  }

  /**
   * @description The token-mint + email-send half of `requestPasswordReset`, run without being
   * awaited by it (see that method's doc comment for why). Never throws — `MailService` already
   * never throws, and `PasswordResetService`/Prisma failures here are logged rather than
   * propagated, since there is no caller left listening by the time this runs. The link points at
   * the app the account actually signs in to — the Admin app for an ADMIN or ADMIN_REVIEWER, the
   * Student PWA for a student — so staff finishing a reset land on their own sign-in screen.
   */
  private async sendResetEmail(userId: string, email: string, role: Role): Promise<void> {
    try {
      const token = await this.passwordReset.createResetToken(userId);
      const appUrl =
        role === Role.STUDENT ? this.appConfig.frontendUrl : this.appConfig.adminFrontendUrl;
      const resetLink = `${appUrl}/reset-password?token=${token}`;
      await this.mail.sendPasswordResetEmail(
        email,
        resetLink,
        this.appConfig.passwordResetTokenTtlMinutes,
      );
    } catch (error) {
      this.logger.error(
        `Failed to prepare/send password reset email: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @description Completes the forgot-password flow: consumes the single-use reset token, sets
   * the new password, and revokes every existing session — same "why" as `changePassword`, a
   * password reset is exactly the moment any earlier session (possibly the attacker's, if this
   * account was actually compromised) needs to stop working. Deliberately does not issue a new
   * session: the ticket's flow is reset → login, so the frontend sends the user to the login page
   * rather than this method minting a fresh access token to skip it.
   * @param dto - Validated reset token + new password.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const userId = await this.passwordReset.consumeResetToken(dto.token);
    if (!userId) {
      throw new BadRequestException('This reset link is invalid or has expired');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('This reset link is invalid or has expired');
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
    });
    await this.tokenRevocation.revokeAllSessionsForUser(userId);
  }

  /**
   * @description The token-mint + email-send half of email verification — called fire-and-forget
   * from `createAccount` and awaited directly from `resendVerificationEmail`. Never throws, same
   * posture as `sendResetEmail`: `MailService` already never throws, and
   * `EmailVerificationService`/Prisma failures here are logged rather than propagated.
   */
  private async sendVerificationEmail(userId: string, email: string): Promise<void> {
    try {
      const token = await this.emailVerification.createVerificationToken(userId);
      const verifyLink = `${this.appConfig.frontendUrl}/verify-email?token=${token}`;
      await this.mail.sendVerificationEmail(
        email,
        verifyLink,
        this.appConfig.emailVerificationTokenTtlMinutes,
      );
    } catch (error) {
      this.logger.error(
        `Failed to prepare/send verification email: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @description Completes the email-verification flow: consumes the single-use verification
   * token and, if the account isn't already verified, stamps `emailVerifiedAt`. Idempotent — a
   * second click on the same link (after it's already been consumed) fails with the same generic
   * "invalid or expired" error as a genuinely bad token, since the token is gone either way.
   * @param token - The raw token read from the verify-email link's query string.
   */
  async verifyEmail(token: string): Promise<void> {
    const userId = await this.emailVerification.consumeVerificationToken(token);
    if (!userId) {
      throw new BadRequestException('This verification link is invalid or has expired');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('This verification link is invalid or has expired');
    }

    if (!user.emailVerifiedAt) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
      });
    }
  }

  /**
   * @description Public "didn't get the link" recovery for someone who can't sign in yet (an
   * unverified student is refused at login, so they have no token for the authenticated route).
   * Sends a fresh link only to an existing, password-based, still-unverified account — and does
   * nothing, silently, in every other case, so the caller learns nothing about which emails are
   * registered (same anti-enumeration rule as `requestPasswordReset`). Not awaited by the
   * controller's response for the same latency/timing reason.
   * @param email - The address typed on the login screen.
   */
  async requestVerificationEmail(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || user.emailVerifiedAt || user.softDeletedAt) {
      return;
    }
    void this.sendVerificationEmail(user.id, user.email);
  }

  /**
   * @description Re-sends the verification email for the signed-in user's own account — the
   * "didn't get the link" recovery path. Authenticated (the caller already has a valid access
   * token), so unlike `requestPasswordReset` there's no anti-enumeration concern: a already-
   * verified account gets an explicit 400 rather than a generic response.
   * @param userId - The authenticated caller's id (`request.user.id`).
   */
  async resendVerificationEmail(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.emailVerifiedAt) {
      throw new BadRequestException('This email is already verified');
    }

    await this.sendVerificationEmail(user.id, user.email);
  }

  /**
   * @description Lists Student accounts for the Admin User Management table, paginated and
   * optionally filtered by an email substring. Scoped to `Role.STUDENT` only — this is student
   * account management, not a general user list, and Admin accounts are never shown here.
   */
  async listStudents(query: ListStudentsQuery): Promise<ListStudentsResult> {
    // `email` is `citext` (see schema.prisma), so this `contains` is already case-insensitive at
    // the database level without needing Prisma's `mode: 'insensitive'`.
    const where: Prisma.UserWhereInput = {
      role: Role.STUDENT,
      ...(query.search ? { email: { contains: query.search } } : {}),
    };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: userSafeSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total };
  }

  /** Most-recently-registered Student accounts, for the Admin dashboard's Recent Activity feed. */
  async getRecentRegistrations(limit: number): Promise<SafeUserRecord[]> {
    return this.prisma.user.findMany({
      where: { role: Role.STUDENT },
      select: userSafeSelect,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /** Student accounts registered since `since`, newest first — the admin's new-student
   *  notification. Capped: only the day's count and the first couple of names are shown. */
  async listStudentsRegisteredSince(since: Date): Promise<SafeUserRecord[]> {
    return this.prisma.user.findMany({
      where: { role: Role.STUDENT, createdAt: { gte: since } },
      select: userSafeSelect,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  /** Ids of every Admin and Admin reviewer except `exceptId` — who hears about someone else's
   *  question bank change. */
  async listStaffIdsExcept(exceptId: string): Promise<string[]> {
    const staff = await this.prisma.user.findMany({
      where: {
        role: { in: [Role.ADMIN, Role.ADMIN_REVIEWER] },
        softDeletedAt: null,
        id: { not: exceptId },
      },
      select: { id: true },
    });
    return staff.map((user) => user.id);
  }

  /**
   * @description Display names ("First Last", falling back to the email) for the given user ids —
   * who wrote, edited or acted on a question in the Review queue. Unknown ids are left out.
   * @param ids - User ids; duplicates are fine.
   */
  async findDisplayNamesByIds(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    return new Map(users.map((user) => [user.id, displayName(user)]));
  }

  /** Every Admin and Admin reviewer, by name — the Review queue history's person filter. */
  async listStaffNames(): Promise<{ id: string; name: string }[]> {
    const staff = await this.prisma.user.findMany({
      where: { role: { in: [Role.ADMIN, Role.ADMIN_REVIEWER] }, softDeletedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    return staff.map((user) => ({ id: user.id, name: displayName(user) }));
  }

  /** Summary counts for the User Management page's KPI cards. */
  async getStudentStats(): Promise<StudentStats> {
    const totalUsers = await this.prisma.user.count({ where: { role: Role.STUDENT } });
    return { totalUsers, activeLast48h: 0 };
  }

  /**
   * @description Trailing-month Student registration counts for the Admin dashboard's User
   * Growth chart, oldest month first. Runs one bounded `count()` per month rather than a single
   * grouped query — simplest correct thing at this project's scale (NFR target: ≥1,000 accounts)
   * and keeps every query going through Prisma's query builder instead of raw SQL. Month
   * boundaries are computed in UTC (`Date.UTC`/`getUTC*`), not the server process's local
   * timezone, to match `createdAt`'s `@db.Timestamptz(3)` storage — using local-time getters here
   * would shift bucket edges relative to the stored instants whenever the API server's `TZ` isn't
   * UTC.
   * @param monthsBack - How many trailing months to include (e.g. 6).
   */
  async getMonthlyRegistrationCounts(monthsBack: number): Promise<MonthlyRegistrationCount[]> {
    const now = new Date();
    const months = Array.from({ length: monthsBack }, (_, index) => {
      const offset = monthsBack - 1 - index;
      return {
        monthStart: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)),
        monthEnd: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset + 1, 1)),
      };
    });

    const counts = await Promise.all(
      months.map(({ monthStart, monthEnd }) =>
        this.prisma.user.count({
          where: { role: Role.STUDENT, createdAt: { gte: monthStart, lt: monthEnd } },
        }),
      ),
    );

    return months.map(({ monthStart }, index) => ({ monthStart, count: counts[index] ?? 0 }));
  }

  /**
   * @description Registers a new Student account with a bcrypt-hashed password and issues a
   * signed JWT session (PREPCIT-SRS "Account Registration" use case). Role is always hardcoded
   * to Student — this method never accepts or trusts a client-supplied role.
   * @param dto - Validated email/password registration payload.
   */
  async register(dto: RegisterDto): Promise<IssuedSession> {
    const user = await this.createAccount(dto, Role.STUDENT);
    return this.issueSession(user);
  }

  /**
   * @description Creates an email/password account — the shared write behind self-service
   * registration (always `STUDENT`) and Admin-created accounts (`POST /admin/users`). Hashes the
   * password with bcrypt and maps a duplicate email to a 409. Issues no session: the caller
   * decides whether the new account gets signed in (registration) or not (an Admin creating
   * someone else's account). `role` must come from server-side code, never a raw request field.
   * @param input - Already-validated email/password/name fields.
   * @param role - The role to create the account with.
   */
  async createAccount(
    input: { email: string; password: string; firstName: string; lastName: string },
    role: Role,
  ): Promise<SafeUserRecord> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    let user: SafeUserRecord;
    try {
      user = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          role,
          firstName: input.firstName,
          lastName: input.lastName,
        },
        select: userSafeSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // A Google-only account has no password to log in with, so "log in" advice would be a
        // dead end — point it at the Google button instead.
        const existing = await this.prisma.user.findUnique({
          where: { email: input.email },
          select: { googleId: true, passwordHash: true },
        });
        throw new ConflictException(
          existing?.googleId && !existing.passwordHash
            ? 'This email is already registered with Google. Use Continue with Google to sign in.'
            : 'An account with this email already exists',
        );
      }
      throw error;
    }

    // Fire-and-forget, same latency rationale as sendResetEmail: neither self-registration nor
    // an Admin adding a user should wait on a Redis round trip + an outbound Resend call before
    // responding. docs/ARCHITECTURE.md §9 "Require email verification before an account is fully
    // active" — a password account starts unverified (emailVerifiedAt stays null) until the link
    // is clicked; a Google account never reaches this method (it self-verifies on creation, see
    // loginOrRegisterWithGoogle).
    void this.sendVerificationEmail(user.id, user.email);

    return user;
  }

  /**
   * @description Verifies email/password credentials and issues a signed JWT session
   * (PREPCIT-SRS "Account Login" use case). Rejects both an unknown email and a Google-only
   * account (no password set) with the same generic error, and always runs bcrypt against
   * *some* hash so response timing can't reveal which emails are registered.
   * @param dto - Validated email/password login payload.
   */
  async login(dto: LoginDto): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_BCRYPT_HASH,
    );

    if (!user || !user.passwordHash || !passwordMatches || user.softDeletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Checked after the password so an unverified status isn't revealed to someone guessing.
    if (user.role === Role.STUDENT && !user.emailVerifiedAt) {
      throw new ForbiddenException('Please verify your email before signing in');
    }

    return this.issueSession(this.toSafeUser(user), { remember: dto.rememberMe ?? true });
  }

  /**
   * @description Rotates a refresh token: verifies it, revokes it immediately, and issues a
   * brand-new access + refresh pair (docs/TO-RESOLVE.md #2, rule 7's "refresh-token rotation"
   * requirement). Revoking the presented token *before* returning the new pair means it's
   * single-use — a captured refresh token (XSS, a proxy log, a stolen device backup) can be
   * replayed at most once, and only until whichever request gets there first; the legitimate
   * client and an attacker racing the same token both can't succeed.
   *
   * The single-use claim is atomic (`TokenRevocationService#claimToken`, Redis `SET NX`), so two
   * concurrent requests presenting the same token can't both slip through a check-then-revoke
   * gap. The new pair keeps the presented token's `sid`, so a later logout still ends the chain.
   *
   * Same fail-closed posture as `JwtStrategy#validate` for the revocation checks: a Redis outage
   * denies refresh rather than silently treating an unrevoked-but-unverifiable token as valid.
   * @param refreshToken - The raw JWT read from the `refreshToken` cookie.
   */
  async refreshSession(refreshToken: string): Promise<IssuedSession> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.appConfig.jwtRefreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token; sign in again');
    }

    // A token minted before `jti`/`type` existed, or an access token presented here despite the
    // distinct signing secrets somehow validating — same self-healing "sign in again" pattern as
    // JwtStrategy#validate.
    if (!payload.jti || payload.type !== 'refresh') {
      throw new UnauthorizedException('Token is not a refresh token; sign in again');
    }

    let userSessionRevoked: boolean;
    let sessionChainRevoked: boolean;
    try {
      [userSessionRevoked, sessionChainRevoked] = await Promise.all([
        this.tokenRevocation.isUserSessionRevoked(payload.sub, tokenIssuedAtMs(payload)),
        payload.sid ? this.tokenRevocation.isSessionRevoked(payload.sid) : Promise.resolve(false),
      ]);
    } catch (error) {
      this.logger.error(
        `Refresh revocation check failed, denying: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException('Unable to verify session status; try again shortly');
    }

    if (userSessionRevoked || sessionChainRevoked) {
      throw new UnauthorizedException('Session has ended; sign in again');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: userSafeSelect,
    });
    if (!user) {
      throw new UnauthorizedException('Account no longer exists; sign in again');
    }

    // Claimed last, right before issuing: `false` means this token was already used or revoked —
    // including by a concurrent request that claimed it a moment ago.
    let claimed: boolean;
    try {
      claimed = await this.tokenRevocation.claimToken(payload.jti, payload.exp);
    } catch (error) {
      this.logger.error(
        `Refresh token claim failed, denying: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException('Unable to verify session status; try again shortly');
    }
    if (!claimed) {
      throw new UnauthorizedException('Session has ended; sign in again');
    }

    return this.issueSession(user, { sid: payload.sid, remember: payload.remember !== false });
  }

  /**
   * @description Signs in via an already-verified Google account, registering a new Student
   * account on first sign-in (PREPCIT-SRS "Account Registration" / ARCHITECTURE.md §6 "Google
   * OAuth 2.0" — OAuth sign-ups default to Student role only). An existing account matched by
   * googleId always wins. An email collision with an existing *local* account is linked only
   * when that account is a never-verified Student (Google has now proven the address; see the
   * inline note on why its password is dropped) — otherwise it is rejected, never silently linked.
   * @param profile - The normalized profile GoogleStrategy#validate produced from Google's OAuth
   * callback.
   */
  async loginOrRegisterWithGoogle(profile: GoogleProfile): Promise<IssuedSession> {
    if (!profile.emailVerified) {
      throw new UnauthorizedException('Google account email is not verified');
    }

    const existingByGoogleId = await this.prisma.user.findUnique({
      where: { googleId: profile.googleId },
    });
    if (existingByGoogleId) {
      return this.issueSession(this.toSafeUser(existingByGoogleId));
    }

    const existingByEmail = await this.prisma.user.findUnique({ where: { email: profile.email } });
    if (existingByEmail) {
      // Google just proved this person owns the address. A Student account that registered with
      // it but never verified it is therefore safe to hand over: link the Google identity and
      // verify it. Its password is dropped — whoever typed it never proved they own the email, so
      // keeping it would let a squatter who pre-registered someone else's address keep a way in.
      // Anything else (a verified account, a staff account, one already linked to another Google
      // identity) is never linked implicitly.
      if (
        existingByEmail.role === Role.STUDENT &&
        !existingByEmail.emailVerifiedAt &&
        !existingByEmail.googleId &&
        !existingByEmail.softDeletedAt
      ) {
        return this.issueSession(
          await this.linkGoogleToUnverifiedAccount(existingByEmail.id, profile),
        );
      }
      throw new ConflictException(
        'An account with this email already exists. Log in with your password instead.',
      );
    }

    let user: SafeUserRecord;
    try {
      user = await this.prisma.user.create({
        data: {
          email: profile.email,
          googleId: profile.googleId,
          role: Role.STUDENT,
          // GoogleProfile carries no name yet (GoogleStrategy#validate doesn't extract one) —
          // firstName/lastName are NOT NULL, so this is a placeholder the Profile page lets the
          // student replace, not a real name.
          firstName: profile.email.split('@')[0] ?? 'Student',
          lastName: '',
          // Google already verified this email, so there's nothing left for us to verify.
          emailVerifiedAt: new Date(),
        },
        select: userSafeSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }

    return this.issueSession(user);
  }

  /**
   * @description Attaches a Google identity to a never-verified Student account and marks it
   * verified, clearing the unproven password (see `loginOrRegisterWithGoogle`). Guarded on
   * `emailVerifiedAt`/`googleId` still being unset so a concurrent verification can't be
   * overwritten.
   */
  private async linkGoogleToUnverifiedAccount(
    userId: string,
    profile: GoogleProfile,
  ): Promise<SafeUserRecord> {
    try {
      const { count } = await this.prisma.user.updateMany({
        where: { id: userId, emailVerifiedAt: null, googleId: null },
        data: { googleId: profile.googleId, emailVerifiedAt: new Date(), passwordHash: null },
      });
      if (count === 0) {
        throw new ConflictException(
          'An account with this email already exists. Log in with your password instead.',
        );
      }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
    return this.findSafeUserById(userId);
  }

  /**
   * @description Ends the single session an access token represents (`POST /auth/logout`): its
   * `jti` goes on the Redis revocation list, so `JwtStrategy#validate` rejects it from the next
   * request on — even though the signature is still cryptographically valid — until it would
   * have expired anyway. Its `sid` is revoked too, which kills the paired refresh token (and any
   * older access token from the same chain) — the refresh cookie is path-scoped to
   * `/auth/refresh`, so this route never sees it to revoke it directly. Idempotent; a second
   * logout with the same token is a no-op.
   * @param session - The `jti`/`sid`/`expiresAt` from `request.user` (see `AuthenticatedUser`).
   */
  async logout(session: Pick<AuthenticatedUser, 'jti' | 'sid' | 'expiresAt'>): Promise<void> {
    await Promise.all([
      this.tokenRevocation.revokeToken(session.jti, session.expiresAt),
      session.sid ? this.tokenRevocation.revokeSession(session.sid) : Promise.resolve(),
    ]);
  }

  /**
   * @description Ends every session a user currently holds, on every device — the mechanism
   * behind logout-all and the Admin forced-invalidation endpoint (e.g. responding to a
   * compromised account, per docs/ARCHITECTURE.md §9). Only tokens issued before this call stop
   * working; the user can sign in again immediately and the new session is unaffected.
   * @param userId - The user whose sessions are being invalidated.
   */
  async revokeAllSessions(userId: string): Promise<void> {
    await this.tokenRevocation.revokeAllSessionsForUser(userId);
  }

  /**
   * @description Strips password (and any other non-safe field) from a raw Prisma User record,
   * for callers that fetched a full row (e.g. to check its password) rather than querying with
   * `userSafeSelect` directly.
   */
  private toSafeUser(user: User): SafeUserRecord {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      schoolId: user.schoolId,
      region: user.region,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
      termsAcceptedAt: user.termsAcceptedAt,
      targetExamDate: user.targetExamDate,
      customTargetExamDate: user.customTargetExamDate,
      goalCompetencyLevel: user.goalCompetencyLevel,
      studyDays: user.studyDays,
      sessionLengthMinutes: user.sessionLengthMinutes,
      firstSuggestedTopicId: user.firstSuggestedTopicId,
      studyPlanConfiguredAt: user.studyPlanConfiguredAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * @description Signs the access + refresh JWT pair for an already-authenticated user record.
   * @param user - The safe (password-excluded) user record to embed in the token payload.
   * @param options - Session chain to continue, and/or a cutoff the new tokens must post-date.
   */
  private issueSession(user: SafeUserRecord, options: IssueSessionOptions = {}): IssuedSession {
    // `jti` (unique per token) is the handle the Redis revocation list keys on — without it a
    // single token couldn't be logged out. Access and refresh tokens get distinct ids so each
    // can be revoked on its own (refresh-token rotation, a later ticket, needs this). The `iat`
    // and `exp` claims are added by `jsonwebtoken` itself.
    // `sid` ties the pair (and every pair rotated from it) into one revocable session chain;
    // `iatMs` is the millisecond issue time the per-user cutoff compares against (`iat` is whole
    // seconds — too coarse when a cutoff and a new session land in the same second).
    const iatMs = Math.max(Date.now(), (options.issuedAfterMs ?? 0) + 1);
    const remember = options.remember ?? true;
    const basePayload = {
      sub: user.id,
      role: user.role,
      sid: options.sid ?? randomUUID(),
      iatMs,
      remember,
    };
    // Access token uses JwtModule's configured default secret/expiry (JWT_ACCESS_SECRET). The
    // `type` claim is defense-in-depth on top of the distinct signing secret below: JwtStrategy
    // rejects anything but `type: 'access'`, so even a signature that somehow validated against
    // the wrong secret (e.g. a misconfigured .env setting both secrets equal — see
    // env.validation.ts) still can't authenticate as an access token.
    const accessToken = this.jwtService.sign({ ...basePayload, jti: randomUUID(), type: 'access' });
    // Refresh token gets its own secret so it can never be presented as a valid access token.
    const refreshToken = this.jwtService.sign(
      { ...basePayload, jti: randomUUID(), type: 'refresh' },
      {
        secret: this.appConfig.jwtRefreshSecret,
        expiresIn: this.appConfig.refreshTokenExpiresIn as JwtSignOptions['expiresIn'],
      },
    );

    return { user, accessToken, refreshToken, remember };
  }
}
