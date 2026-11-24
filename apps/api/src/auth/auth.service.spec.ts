import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import * as bcrypt from 'bcrypt';
import { Prisma, Role } from '@topsprep/db';
import { PrismaService } from '../prisma/index.js';
// Imported from its own file, not the config/index.js barrel — the barrel also re-exports
// AppConfigModule, whose ConfigModule.forRoot({ validate }) call runs eagerly on import
// (a documented @nestjs/config behavior), which this test's mocked provider doesn't need.
import { AppConfigService } from '../config/app-config.service.js';
import { MailService } from '../mail/index.js';
import { SchoolService } from '../school/index.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { TokenRevocationService } from './token-revocation.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';
import type { GoogleProfile } from './interfaces/google-profile.interface.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    examDate: {
      findUnique: ReturnType<typeof vi.fn>;
    };
  };
  let jwt: { sign: ReturnType<typeof vi.fn>; verifyAsync: ReturnType<typeof vi.fn> };
  let appConfig: {
    jwtRefreshSecret: string;
    refreshTokenExpiresIn: string;
    frontendUrl: string;
    adminFrontendUrl: string;
    passwordResetTokenTtlMinutes: number;
    emailVerificationTokenTtlMinutes: number;
  };
  let tokenRevocation: {
    revokeToken: ReturnType<typeof vi.fn>;
    revokeAllSessionsForUser: ReturnType<typeof vi.fn>;
    revokeSession: ReturnType<typeof vi.fn>;
    claimToken: ReturnType<typeof vi.fn>;
    isSessionRevoked: ReturnType<typeof vi.fn>;
    isUserSessionRevoked: ReturnType<typeof vi.fn>;
  };
  let passwordReset: {
    createResetToken: ReturnType<typeof vi.fn>;
    consumeResetToken: ReturnType<typeof vi.fn>;
  };
  let emailVerification: {
    createVerificationToken: ReturnType<typeof vi.fn>;
    consumeVerificationToken: ReturnType<typeof vi.fn>;
  };
  let mail: {
    sendPasswordResetEmail: ReturnType<typeof vi.fn>;
    sendVerificationEmail: ReturnType<typeof vi.fn>;
  };
  let schoolService: { resolveForUser: ReturnType<typeof vi.fn> };

  const dto: RegisterDto = {
    email: 'student@example.com',
    password: 'Sup3rSecret!',
    firstName: 'Juan',
    lastName: 'Dela Cruz',
  };
  const safeUser = {
    id: 'user_1',
    email: dto.email,
    role: Role.STUDENT,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    prisma = {
      user: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
      examDate: { findUnique: vi.fn() },
    };
    jwt = { sign: vi.fn().mockReturnValue('signed.jwt.token'), verifyAsync: vi.fn() };
    appConfig = {
      jwtRefreshSecret: 'a'.repeat(32),
      refreshTokenExpiresIn: '7d',
      frontendUrl: 'https://app.topsprep.io',
      adminFrontendUrl: 'https://admin.topsprep.io',
      passwordResetTokenTtlMinutes: 30,
      emailVerificationTokenTtlMinutes: 1440,
    };
    tokenRevocation = {
      revokeToken: vi.fn(),
      revokeAllSessionsForUser: vi.fn().mockResolvedValue(1_700_000_000_000),
      revokeSession: vi.fn(),
      claimToken: vi.fn().mockResolvedValue(true),
      isSessionRevoked: vi.fn().mockResolvedValue(false),
      isUserSessionRevoked: vi.fn().mockResolvedValue(false),
    };
    passwordReset = {
      createResetToken: vi.fn().mockResolvedValue('raw-reset-token'),
      consumeResetToken: vi.fn(),
    };
    emailVerification = {
      createVerificationToken: vi.fn().mockResolvedValue('raw-verification-token'),
      consumeVerificationToken: vi.fn(),
    };
    mail = { sendPasswordResetEmail: vi.fn(), sendVerificationEmail: vi.fn() };
    schoolService = {
      resolveForUser: vi
        .fn()
        .mockImplementation((input) =>
          Promise.resolve('schoolId' in input ? input.schoolId : 'resolved-school-id'),
        ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: AppConfigService, useValue: appConfig },
        { provide: TokenRevocationService, useValue: tokenRevocation },
        { provide: PasswordResetService, useValue: passwordReset },
        { provide: EmailVerificationService, useValue: emailVerification },
        { provide: MailService, useValue: mail },
        { provide: SchoolService, useValue: schoolService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('creates a Student account with a hashed password and returns a signed session', async () => {
      prisma.user.create.mockResolvedValue(safeUser);

      const result = await service.register(dto);

      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.user.create.mock.calls[0]?.[0];
      expect(createArgs.data.email).toBe(dto.email);
      expect(createArgs.data.role).toBe(Role.STUDENT);
      expect(createArgs.data.passwordHash).not.toBe(dto.password);
      expect(createArgs.select).toEqual({
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        schoolId: true,
        region: true,
        role: true,
        emailVerifiedAt: true,
        termsAcceptedAt: true,
        targetExamDate: true,
        customTargetExamDate: true,
        goalCompetencyLevel: true,
        studyDays: true,
        sessionLengthMinutes: true,
        firstSuggestedTopicId: true,
        studyPlanConfiguredAt: true,
        createdAt: true,
        updatedAt: true,
      });

      expect(result.user).toEqual(safeUser);
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(jwt.sign).toHaveBeenCalledTimes(2);

      // Both tokens carry a `jti` (the revocation-list handle), and the two ids differ so each
      // token can be revoked independently.
      const accessPayload = jwt.sign.mock.calls[0]?.[0];
      const refreshPayload = jwt.sign.mock.calls[1]?.[0];
      expect(typeof accessPayload.jti).toBe('string');
      expect(typeof refreshPayload.jti).toBe('string');
      expect(accessPayload.jti).not.toBe(refreshPayload.jti);
      expect(accessPayload).toMatchObject({ sub: safeUser.id, role: Role.STUDENT });

      // The `type` claim is the second line of defense (alongside the distinct signing secrets)
      // keeping a refresh token from validating as an access token — see JwtStrategy#validate.
      expect(accessPayload.type).toBe('access');
      expect(refreshPayload.type).toBe('refresh');
    });

    it('never accepts a client-supplied role — always hardcodes Student', async () => {
      prisma.user.create.mockResolvedValue(safeUser);

      await service.register({ ...dto, role: 'ADMIN' } as unknown as RegisterDto);

      const createArgs = prisma.user.create.mock.calls[0]?.[0];
      expect(createArgs.data.role).toBe(Role.STUDENT);
    });

    it('throws ConflictException on a duplicate email (Prisma P2002)', async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(service.register(dto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('tells a Google-only email to use Google sign-in instead of "log in"', async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      prisma.user.findUnique.mockResolvedValue({ googleId: 'google-sub-123', passwordHash: null });

      await expect(service.register(dto)).rejects.toThrow('Continue with Google');
    });

    it('rethrows unexpected errors instead of swallowing them', async () => {
      const unexpected = new Error('connection refused');
      prisma.user.create.mockRejectedValue(unexpected);

      await expect(service.register(dto)).rejects.toBe(unexpected);
    });
  });

  describe('login', () => {
    const loginDto: LoginDto = { email: dto.email, password: dto.password };
    let passwordHash: string;

    beforeAll(async () => {
      // Low cost factor — this is purely for test speed, not the app's real BCRYPT_SALT_ROUNDS.
      passwordHash = await bcrypt.hash(dto.password, 4);
    });

    const verifiedAt = new Date('2026-11-01T00:00:00.000Z');

    it('rejects a correct password on an unverified student account with ForbiddenException', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash,
        emailVerifiedAt: null,
      });

      await expect(service.login(loginDto)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it.each([
      ['defaults to a remembered session', undefined, true],
      ['honours Remember me checked', true, true],
      ['honours Remember me unchecked', false, false],
    ])('%s', async (_label, rememberMe, expected) => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash,
        emailVerifiedAt: verifiedAt,
      });

      const result = await service.login({ ...loginDto, rememberMe });

      expect(result.remember).toBe(expected);
      // Stamped on both tokens so every later rotation keeps the same choice.
      for (const [claims] of jwt.sign.mock.calls) {
        expect(claims).toMatchObject({ remember: expected });
      }
    });

    it('verifies credentials and returns a signed session', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash,
        emailVerifiedAt: verifiedAt,
      });

      const result = await service.login(loginDto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: loginDto.email } });
      expect(result.user).toEqual({ ...safeUser, emailVerifiedAt: verifiedAt });
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
    });

    it('rejects an unknown email with UnauthorizedException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an incorrect password with UnauthorizedException', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash,
        emailVerifiedAt: null,
      });

      await expect(
        service.login({ ...loginDto, password: 'WrongPassword1' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a Google-only account that has no password set', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash: null,
        emailVerifiedAt: null,
      });

      await expect(service.login(loginDto)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a soft-deleted account even with the correct password', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash,
        emailVerifiedAt: null,
        softDeletedAt: new Date('2026-10-01T00:00:00Z'),
      });

      await expect(service.login(loginDto)).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('loginOrRegisterWithGoogle', () => {
    const googleProfile: GoogleProfile = {
      googleId: 'google-sub-123',
      email: 'student@example.com',
      emailVerified: true,
    };

    it('rejects an unverified Google email without querying the database', async () => {
      await expect(
        service.loginOrRegisterWithGoogle({ ...googleProfile, emailVerified: false }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('logs in an existing account matched by googleId, without creating a new one', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        ...safeUser,
        googleId: googleProfile.googleId,
        passwordHash: null,
        emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
      });

      const result = await service.loginOrRegisterWithGoogle(googleProfile);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { googleId: googleProfile.googleId },
      });
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.accessToken).toBe('signed.jwt.token');
    });

    it('registers a new Student account on first sign-in, pre-verified', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      prisma.user.create.mockResolvedValue({
        ...safeUser,
        emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
      });

      await service.loginOrRegisterWithGoogle(googleProfile);

      expect(prisma.user.findUnique).toHaveBeenNthCalledWith(1, {
        where: { googleId: googleProfile.googleId },
      });
      expect(prisma.user.findUnique).toHaveBeenNthCalledWith(2, {
        where: { email: googleProfile.email },
      });

      const createArgs = prisma.user.create.mock.calls[0]?.[0];
      expect(createArgs.data.email).toBe(googleProfile.email);
      expect(createArgs.data.googleId).toBe(googleProfile.googleId);
      expect(createArgs.data.role).toBe(Role.STUDENT);
      expect(createArgs.data.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('rejects with ConflictException when the email already belongs to a local account', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null) // no match by googleId
        .mockResolvedValueOnce({
          ...safeUser,
          passwordHash: 'some-hash',
          googleId: null,
          emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
        }); // verified local account matched by email

      await expect(service.loginOrRegisterWithGoogle(googleProfile)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    describe('same email as an existing local account', () => {
      const unverifiedLocal = {
        ...safeUser,
        passwordHash: 'squatter-hash',
        googleId: null,
        emailVerifiedAt: null,
        softDeletedAt: null,
      };

      it('links Google to a never-verified Student account, verifies it and drops its password', async () => {
        prisma.user.findUnique
          .mockResolvedValueOnce(null) // by googleId
          .mockResolvedValueOnce(unverifiedLocal) // by email
          .mockResolvedValueOnce({ ...safeUser, emailVerifiedAt: new Date() }); // re-read after link
        prisma.user.updateMany.mockResolvedValue({ count: 1 });

        const result = await service.loginOrRegisterWithGoogle(googleProfile);

        expect(prisma.user.updateMany).toHaveBeenCalledWith({
          where: { id: 'user_1', emailVerifiedAt: null, googleId: null },
          data: {
            googleId: googleProfile.googleId,
            emailVerifiedAt: expect.any(Date),
            passwordHash: null,
          },
        });
        expect(prisma.user.create).not.toHaveBeenCalled();
        expect(result.accessToken).toBe('signed.jwt.token');
        expect(result.user).not.toHaveProperty('passwordHash');
      });

      it.each([
        ['a verified account', { emailVerifiedAt: new Date('2026-01-01T00:00:00Z') }],
        ['a staff account', { role: Role.ADMIN }],
        ['an account already linked to another Google identity', { googleId: 'other-sub' }],
        ['a deleted account', { softDeletedAt: new Date('2026-02-01T00:00:00Z') }],
      ])('never links %s', async (_label, override) => {
        prisma.user.findUnique
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ ...unverifiedLocal, ...override });

        await expect(service.loginOrRegisterWithGoogle(googleProfile)).rejects.toBeInstanceOf(
          ConflictException,
        );
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
      });

      it('refuses when the account got verified between the lookup and the link', async () => {
        prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(unverifiedLocal);
        prisma.user.updateMany.mockResolvedValue({ count: 0 });

        await expect(service.loginOrRegisterWithGoogle(googleProfile)).rejects.toBeInstanceOf(
          ConflictException,
        );
      });
    });

    it('throws ConflictException on a duplicate-email race during create (Prisma P2002)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(service.loginOrRegisterWithGoogle(googleProfile)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('refreshSession', () => {
    const validPayload = {
      sub: safeUser.id,
      jti: 'refresh-jti-1',
      sid: 'sid-1',
      type: 'refresh' as const,
      iat: 1_700_000_000,
      iatMs: 1_700_000_000_123,
      exp: 1_900_000_000,
    };

    it('verifies, claims the old refresh token, and issues a brand-new pair', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      prisma.user.findUnique.mockResolvedValue(safeUser);

      const result = await service.refreshSession('raw.refresh.token');

      expect(jwt.verifyAsync).toHaveBeenCalledWith('raw.refresh.token', {
        secret: appConfig.jwtRefreshSecret,
      });
      expect(tokenRevocation.isUserSessionRevoked).toHaveBeenCalledWith(
        safeUser.id,
        validPayload.iatMs,
      );
      expect(tokenRevocation.isSessionRevoked).toHaveBeenCalledWith('sid-1');
      expect(tokenRevocation.claimToken).toHaveBeenCalledWith('refresh-jti-1', validPayload.exp);
      // The rotated pair continues the same session chain, so a later logout still ends it.
      for (const [claims] of jwt.sign.mock.calls) {
        expect(claims).toMatchObject({ sid: 'sid-1' });
      }
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(result.user).toEqual(safeUser);
    });

    it('keeps a session-only login session-only when the refresh token is rotated', async () => {
      jwt.verifyAsync.mockResolvedValue({ ...validPayload, remember: false });
      prisma.user.findUnique.mockResolvedValue(safeUser);

      const result = await service.refreshSession('raw.refresh.token');

      expect(result.remember).toBe(false);
    });

    it('rejects a signature-invalid or expired token without touching revocation/prisma', async () => {
      jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));

      await expect(service.refreshSession('bad.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenRevocation.claimToken).not.toHaveBeenCalled();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects a token missing jti', async () => {
      jwt.verifyAsync.mockResolvedValue({ ...validPayload, jti: undefined });

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects an access token presented as a refresh token', async () => {
      jwt.verifyAsync.mockResolvedValue({ ...validPayload, type: 'access' });

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    // Covers both a replayed token and two concurrent requests racing the same token — the claim
    // is atomic, so only one of them can get `true`.
    it('rejects an already-used refresh token without issuing a new pair', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      prisma.user.findUnique.mockResolvedValue(safeUser);
      tokenRevocation.claimToken.mockResolvedValue(false);

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('rejects a refresh token whose session chain was logged out', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      tokenRevocation.isSessionRevoked.mockResolvedValue(true);

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenRevocation.claimToken).not.toHaveBeenCalled();
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('starts a new session chain for a legacy token with no sid', async () => {
      jwt.verifyAsync.mockResolvedValue({ ...validPayload, sid: undefined, iatMs: undefined });
      prisma.user.findUnique.mockResolvedValue(safeUser);

      await service.refreshSession('raw.refresh.token');

      expect(tokenRevocation.isSessionRevoked).not.toHaveBeenCalled();
      // Falls back to the start of the `iat` second — the conservative reading.
      expect(tokenRevocation.isUserSessionRevoked).toHaveBeenCalledWith(
        safeUser.id,
        validPayload.iat * 1000,
      );
      expect(jwt.sign.mock.calls[0]?.[0].sid).toEqual(expect.any(String));
    });

    it('rejects a token issued before a logout-all cutoff', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      tokenRevocation.isUserSessionRevoked.mockResolvedValue(true);

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenRevocation.claimToken).not.toHaveBeenCalled();
    });

    // Fail-closed — same posture as JwtStrategy#validate (docs/TO-RESOLVE.md #28): a Redis outage
    // must deny refresh, never silently treat an unverifiable token as valid.
    it('fails closed with ServiceUnavailableException when the revocation check itself errors', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      tokenRevocation.isUserSessionRevoked.mockRejectedValue(new Error('connect ECONNREFUSED'));

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(tokenRevocation.claimToken).not.toHaveBeenCalled();
    });

    it('fails closed with ServiceUnavailableException when the claim itself errors', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      prisma.user.findUnique.mockResolvedValue(safeUser);
      tokenRevocation.claimToken.mockRejectedValue(new Error('connect ECONNREFUSED'));

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('rejects when the account no longer exists', async () => {
      jwt.verifyAsync.mockResolvedValue(validPayload);
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.refreshSession('raw.refresh.token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenRevocation.claimToken).not.toHaveBeenCalled();
    });
  });

  describe('updateProfile', () => {
    it('updates only the fields present in the dto, leaving the rest untouched', async () => {
      prisma.user.update.mockResolvedValue({ ...safeUser, firstName: 'Juan' });

      await service.updateProfile('user_1', { firstName: 'Juan' });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          firstName: 'Juan',
          lastName: undefined,
          email: undefined,
          schoolId: undefined,
          region: undefined,
        },
        select: expect.objectContaining({ id: true, email: true }),
      });
      expect(schoolService.resolveForUser).not.toHaveBeenCalled();
    });

    it('resolves a schoolId pick through SchoolService, verifying it exists', async () => {
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateProfile('user_1', { schoolId: 'school_1' });

      expect(schoolService.resolveForUser).toHaveBeenCalledWith({ schoolId: 'school_1' });
      expect(prisma.user.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ schoolId: 'school_1' }) }),
      );
    });

    it('resolves a manual schoolName through SchoolService', async () => {
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateProfile('user_1', { schoolName: '  Cebu Institute of Technology ' });

      expect(schoolService.resolveForUser).toHaveBeenCalledWith({
        schoolName: '  Cebu Institute of Technology ',
      });
      expect(prisma.user.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ schoolId: 'resolved-school-id' }),
        }),
      );
    });

    it('clears schoolId for a null/blank schoolId or schoolName, without calling SchoolService', async () => {
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateProfile('user_1', { schoolId: null, region: null });
      expect(prisma.user.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ schoolId: null, region: null }),
        }),
      );

      await service.updateProfile('user_1', { schoolName: '   ' });
      expect(prisma.user.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ schoolId: null }) }),
      );

      expect(schoolService.resolveForUser).not.toHaveBeenCalled();
    });

    it('rejects when both schoolId and schoolName are set', async () => {
      await expect(
        service.updateProfile('user_1', { schoolId: 'school_1', schoolName: 'New School' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('throws ConflictException on a duplicate email (Prisma P2002)', async () => {
      prisma.user.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.updateProfile('user_1', { email: 'taken@example.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rethrows unexpected errors instead of swallowing them', async () => {
      const unexpected = new Error('connection refused');
      prisma.user.update.mockRejectedValue(unexpected);

      await expect(service.updateProfile('user_1', { firstName: 'Juan' })).rejects.toBe(unexpected);
    });
  });

  describe('acceptTerms', () => {
    it('stamps termsAcceptedAt only when it is still unset, so a retry keeps the first timestamp', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 1 });

      await service.acceptTerms('user_1');

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'user_1', termsAcceptedAt: null },
        data: { termsAcceptedAt: expect.any(Date) },
      });
    });
  });

  describe('updateStudentExamGoal', () => {
    it('writes an official date to targetExamDate and clears customTargetExamDate', async () => {
      const officialDate = new Date('2026-12-15T00:00:00.000Z');
      prisma.examDate.findUnique.mockResolvedValue({
        date: officialDate,
        name: 'Dec 2026',
        isOpen: true,
        isOver: false,
      });
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateStudentExamGoal('user_1', { targetExamDate: officialDate });

      expect(prisma.examDate.findUnique).toHaveBeenCalledWith({ where: { date: officialDate } });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { targetExamDate: officialDate, customTargetExamDate: null },
        select: expect.objectContaining({ id: true }),
      });
    });

    it('falls back to customTargetExamDate for a date with no matching ExamDate row, avoiding the FK violation', async () => {
      const pickedDate = new Date('2026-12-20T00:00:00.000Z');
      prisma.examDate.findUnique.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateStudentExamGoal('user_1', { targetExamDate: pickedDate });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { targetExamDate: null, customTargetExamDate: pickedDate },
        select: expect.objectContaining({ id: true }),
      });
    });

    it('clears both date columns when targetExamDate is explicitly nulled ("haven\'t decided yet")', async () => {
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateStudentExamGoal('user_1', { targetExamDate: null });

      expect(prisma.examDate.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { targetExamDate: null, customTargetExamDate: null },
        select: expect.objectContaining({ id: true }),
      });
    });

    it('leaves both date columns untouched when targetExamDate is omitted', async () => {
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateStudentExamGoal('user_1', { goalCompetencyLevel: 4 });

      expect(prisma.examDate.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { goalCompetencyLevel: 4 },
        select: expect.objectContaining({ id: true }),
      });
    });
  });

  describe('updateStudentStudyPlan', () => {
    it('routes a non-official exam date to customTargetExamDate the same way updateStudentExamGoal does', async () => {
      const pickedDate = new Date('2026-12-25T00:00:00.000Z');
      prisma.examDate.findUnique.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue(safeUser);

      await service.updateStudentStudyPlan('user_1', {
        studyDays: [true, true, true, true, true, false, false],
        targetExamDate: pickedDate,
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          studyDays: [true, true, true, true, true, false, false],
          targetExamDate: null,
          customTargetExamDate: pickedDate,
          studyPlanConfiguredAt: expect.any(Date),
        },
        select: expect.objectContaining({ id: true }),
      });
    });
  });

  describe('changePassword', () => {
    const changePasswordDto = { currentPassword: 'OldPassw0rd!', newPassword: 'NewPassw0rd!' };
    let currentPasswordHash: string;

    beforeAll(async () => {
      // Low cost factor — this is purely for test speed, not the app's real BCRYPT_SALT_ROUNDS.
      currentPasswordHash = await bcrypt.hash(changePasswordDto.currentPassword, 4);
    });

    it('verifies the current password, rehashes, and rotates every session', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });
      prisma.user.update.mockResolvedValue(safeUser);

      const result = await service.changePassword('user_1', changePasswordDto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        select: { passwordHash: true },
      });
      const updateArgs = prisma.user.update.mock.calls[0]?.[0];
      expect(updateArgs.where).toEqual({ id: 'user_1' });
      expect(updateArgs.data.passwordHash).not.toBe(changePasswordDto.newPassword);
      expect(updateArgs.data.passwordHash).not.toBe(currentPasswordHash);

      // Every prior session (including, notionally, the one that authorized this very request)
      // is revoked, and a brand-new pair is issued in the same call.
      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
    });

    // Regression: the new session used to share the cutoff's wall-clock second and be revoked by
    // it, signing the user out on their very next request after changing their password.
    it('stamps the new session strictly after the cutoff it just wrote', async () => {
      const cutoffMs = Date.now() + 60_000; // even a cutoff "ahead" of the clock is post-dated
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });
      prisma.user.update.mockResolvedValue(safeUser);
      tokenRevocation.revokeAllSessionsForUser.mockResolvedValue(cutoffMs);

      await service.changePassword('user_1', changePasswordDto);

      expect(jwt.sign).toHaveBeenCalledTimes(2);
      for (const [claims] of jwt.sign.mock.calls) {
        expect(claims.iatMs).toBeGreaterThan(cutoffMs);
      }
    });

    it('rejects an incorrect current password without touching the stored hash', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });

      await expect(
        service.changePassword('user_1', { ...changePasswordDto, currentPassword: 'WrongOne1!' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('rejects a Google-only account that has no password to change', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: null });

      await expect(service.changePassword('user_1', changePasswordDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects when the account no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.changePassword('user_1', changePasswordDto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('setPassword', () => {
    const setPasswordDto = { newPassword: 'NewPassw0rd!' };

    it('gives a Google-only account its first password and rotates every session', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: null });
      prisma.user.update.mockResolvedValue(safeUser);

      const result = await service.setPassword('user_1', setPasswordDto);

      const updateArgs = prisma.user.update.mock.calls[0]?.[0];
      // The null condition in `where` is what makes a concurrent second call fail.
      expect(updateArgs.where).toEqual({ id: 'user_1', passwordHash: null });
      expect(updateArgs.data.passwordHash).not.toBe(setPasswordDto.newPassword);
      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
      expect(result.accessToken).toBe('signed.jwt.token');
    });

    it('refuses an account that already has a password', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: 'existing-hash' });

      await expect(service.setPassword('user_1', setPasswordDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('refuses when a concurrent call set the password first', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: null });
      prisma.user.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('not found', {
          code: 'P2025',
          clientVersion: 'test',
        }),
      );

      await expect(service.setPassword('user_1', setPasswordDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('rejects when the account no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.setPassword('user_1', setPasswordDto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('deleteAccount', () => {
    const deleteDto = { currentPassword: 'CorrectPassw0rd!' };
    let currentPasswordHash: string;

    beforeAll(async () => {
      currentPasswordHash = await bcrypt.hash(deleteDto.currentPassword, 4);
    });

    it('verifies the current password, scrubs identity fields, and revokes every session', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });
      prisma.user.update.mockResolvedValue({});

      await service.deleteAccount('user_1', deleteDto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          email: 'deleted-user_1@deleted.topsprep.invalid',
          firstName: '[deleted]',
          lastName: '[deleted]',
          passwordHash: null,
          googleId: null,
          softDeletedAt: expect.any(Date),
        },
      });
      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
    });

    it('rejects an incorrect current password without scrubbing anything', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });

      await expect(
        service.deleteAccount('user_1', { currentPassword: 'WrongOne1!' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('requires currentPassword for a password account', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: currentPasswordHash });

      await expect(service.deleteAccount('user_1', {})).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('skips the password check for a Google-only account', async () => {
      prisma.user.findUnique.mockResolvedValue({ passwordHash: null });
      prisma.user.update.mockResolvedValue({});

      await service.deleteAccount('user_1', {});

      expect(prisma.user.update).toHaveBeenCalled();
      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
    });

    it('rejects when the account no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.deleteAccount('user_1', deleteDto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('requestPasswordReset', () => {
    it('resolves before the token mint / email send complete, then mints and emails the link', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...safeUser, passwordHash: 'some-hash' });

      await service.requestPasswordReset(safeUser.email);

      // The whole point (anti-enumeration timing) is that this method doesn't wait on the
      // background work — so right after it resolves, the mail call hasn't necessarily fired yet.
      await vi.waitFor(() => {
        expect(mail.sendPasswordResetEmail).toHaveBeenCalledWith(
          safeUser.email,
          'https://app.topsprep.io/reset-password?token=raw-reset-token',
          30,
        );
      });
      expect(passwordReset.createResetToken).toHaveBeenCalledWith(safeUser.id);
    });

    it.each([Role.ADMIN, Role.ADMIN_REVIEWER])(
      "points an %s account's reset link at the Admin app",
      async (role) => {
        prisma.user.findUnique.mockResolvedValue({
          ...safeUser,
          role,
          passwordHash: 'some-hash',
        });

        await service.requestPasswordReset(safeUser.email);

        await vi.waitFor(() => {
          expect(mail.sendPasswordResetEmail).toHaveBeenCalledWith(
            safeUser.email,
            'https://admin.topsprep.io/reset-password?token=raw-reset-token',
            30,
          );
        });
      },
    );

    it('is a silent no-op for an unknown email (anti-enumeration)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.requestPasswordReset('nobody@example.com')).resolves.toBeUndefined();
      expect(passwordReset.createResetToken).not.toHaveBeenCalled();
      expect(mail.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('is a silent no-op for a Google-only account with no password', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...safeUser, passwordHash: null });

      await expect(service.requestPasswordReset(safeUser.email)).resolves.toBeUndefined();
      expect(passwordReset.createResetToken).not.toHaveBeenCalled();
      expect(mail.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('logs rather than throws when the background token mint fails', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...safeUser, passwordHash: 'some-hash' });
      passwordReset.createResetToken.mockRejectedValueOnce(new Error('redis down'));

      await expect(service.requestPasswordReset(safeUser.email)).resolves.toBeUndefined();
      await vi.waitFor(() => {
        expect(passwordReset.createResetToken).toHaveBeenCalled();
      });
      expect(mail.sendPasswordResetEmail).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const resetDto: ResetPasswordDto = { token: 'raw-reset-token', newPassword: 'NewPassw0rd!' };

    it('consumes the token, rehashes the password, and revokes every session', async () => {
      passwordReset.consumeResetToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        passwordHash: 'old-hash',
      });
      prisma.user.update.mockResolvedValue({ ...safeUser, id: 'user_1' });

      await service.resetPassword(resetDto);

      expect(passwordReset.consumeResetToken).toHaveBeenCalledWith(resetDto.token);
      const updateArgs = prisma.user.update.mock.calls[0]?.[0];
      expect(updateArgs.where).toEqual({ id: 'user_1' });
      expect(updateArgs.data.passwordHash).not.toBe(resetDto.newPassword);
      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
    });

    it('does not issue a new session — the flow is reset then a fresh login', async () => {
      passwordReset.consumeResetToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        passwordHash: 'old-hash',
      });
      prisma.user.update.mockResolvedValue({ ...safeUser, id: 'user_1' });

      const result = await service.resetPassword(resetDto);

      expect(result).toBeUndefined();
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('rejects an invalid, expired, or already-used token', async () => {
      passwordReset.consumeResetToken.mockResolvedValue(null);

      await expect(service.resetPassword(resetDto)).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('rejects when the token is valid but the account no longer exists', async () => {
      passwordReset.consumeResetToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.resetPassword(resetDto)).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    it('consumes the token and stamps emailVerifiedAt when the account is still unverified', async () => {
      emailVerification.consumeVerificationToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        emailVerifiedAt: null,
      });
      prisma.user.update.mockResolvedValue({ ...safeUser, id: 'user_1' });

      await service.verifyEmail('raw-verification-token');

      expect(emailVerification.consumeVerificationToken).toHaveBeenCalledWith(
        'raw-verification-token',
      );
      const updateArgs = prisma.user.update.mock.calls[0]?.[0];
      expect(updateArgs.where).toEqual({ id: 'user_1' });
      expect(updateArgs.data.emailVerifiedAt).toBeInstanceOf(Date);
    });

    it('is a no-op write when the account is already verified', async () => {
      emailVerification.consumeVerificationToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
      });

      await service.verifyEmail('raw-verification-token');

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects an invalid, expired, or already-used token', async () => {
      emailVerification.consumeVerificationToken.mockResolvedValue(null);

      await expect(service.verifyEmail('bad-token')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects when the token is valid but the account no longer exists', async () => {
      emailVerification.consumeVerificationToken.mockResolvedValue('user_1');
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.verifyEmail('raw-verification-token')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('requestVerificationEmail (public)', () => {
    const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

    it('sends a fresh link to an existing, unverified password account', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash: 'hash',
        emailVerifiedAt: null,
        softDeletedAt: null,
      });

      await service.requestVerificationEmail(safeUser.email);
      await flush();

      expect(emailVerification.createVerificationToken).toHaveBeenCalledWith('user_1');
      expect(mail.sendVerificationEmail).toHaveBeenCalled();
    });

    it.each([
      ['an unknown email', null],
      [
        'an already-verified account',
        { passwordHash: 'h', emailVerifiedAt: new Date(), softDeletedAt: null },
      ],
      [
        'a Google-only account (no password)',
        { passwordHash: null, emailVerifiedAt: null, softDeletedAt: null },
      ],
      [
        'a deleted account',
        { passwordHash: 'h', emailVerifiedAt: null, softDeletedAt: new Date() },
      ],
    ])('does nothing, and does not throw, for %s', async (_label, row) => {
      prisma.user.findUnique.mockResolvedValue(row === null ? null : { ...safeUser, ...row });

      await expect(service.requestVerificationEmail(safeUser.email)).resolves.toBeUndefined();
      await flush();

      expect(emailVerification.createVerificationToken).not.toHaveBeenCalled();
      expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
    });
  });

  describe('resendVerificationEmail', () => {
    it('mints and emails a fresh verification link for an unverified account', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        emailVerifiedAt: null,
      });

      await service.resendVerificationEmail('user_1');

      expect(emailVerification.createVerificationToken).toHaveBeenCalledWith('user_1');
      expect(mail.sendVerificationEmail).toHaveBeenCalledWith(
        safeUser.email,
        'https://app.topsprep.io/verify-email?token=raw-verification-token',
        1440,
      );
    });

    it('rejects an already-verified account', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        id: 'user_1',
        emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
      });

      await expect(service.resendVerificationEmail('user_1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(emailVerification.createVerificationToken).not.toHaveBeenCalled();
    });

    it('rejects when the account no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.resendVerificationEmail('user_1')).rejects.toThrow();
      expect(emailVerification.createVerificationToken).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes the access token by jti and its whole session chain by sid', async () => {
      await service.logout({ jti: 'jti-abc', sid: 'sid-abc', expiresAt: 1_900_000_000 });

      expect(tokenRevocation.revokeToken).toHaveBeenCalledWith('jti-abc', 1_900_000_000);
      // The sid revocation is what kills the paired refresh token (the cookie never reaches here).
      expect(tokenRevocation.revokeSession).toHaveBeenCalledWith('sid-abc');
      expect(tokenRevocation.revokeAllSessionsForUser).not.toHaveBeenCalled();
    });

    it('still revokes the jti for a legacy token with no sid', async () => {
      await service.logout({ jti: 'jti-abc', expiresAt: 1_900_000_000 });

      expect(tokenRevocation.revokeToken).toHaveBeenCalledWith('jti-abc', 1_900_000_000);
      expect(tokenRevocation.revokeSession).not.toHaveBeenCalled();
    });
  });

  describe('revokeAllSessions', () => {
    it('delegates to the revocation list to end every session for the user', async () => {
      await service.revokeAllSessions('user_1');

      expect(tokenRevocation.revokeAllSessionsForUser).toHaveBeenCalledWith('user_1');
      expect(tokenRevocation.revokeToken).not.toHaveBeenCalled();
    });
  });
});
