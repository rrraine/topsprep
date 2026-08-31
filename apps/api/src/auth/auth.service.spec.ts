import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import { Prisma, Role } from '@topsprep/db';
import { PrismaService } from '../prisma/index.js';
// Imported from its own file, not the config/index.js barrel — the barrel also re-exports
// AppConfigModule, whose ConfigModule.forRoot({ validate }) call runs eagerly on import
// (a documented @nestjs/config behavior), which this test's mocked provider doesn't need.
import { AppConfigService } from '../config/app-config.service.js';
import { AuthService } from './auth.service.js';
import type { RegisterDto } from './dto/register.dto.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { create: ReturnType<typeof vi.fn> } };
  let jwt: { sign: ReturnType<typeof vi.fn> };
  let appConfig: { jwtRefreshSecret: string; refreshTokenExpiresIn: string };

  const dto: RegisterDto = { email: 'student@example.com', password: 'Sup3rSecret!' };
  const safeUser = {
    id: 'user_1',
    email: dto.email,
    role: Role.STUDENT,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    prisma = { user: { create: vi.fn() } };
    jwt = { sign: vi.fn().mockReturnValue('signed.jwt.token') };
    appConfig = { jwtRefreshSecret: 'a'.repeat(32), refreshTokenExpiresIn: '7d' };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('creates a Student account with a hashed password and returns a signed session', async () => {
      prisma.user.create.mockResolvedValue(safeUser);

      const result = await service.register(dto);

      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.user.create.mock.calls[0][0];
      expect(createArgs.data.email).toBe(dto.email);
      expect(createArgs.data.role).toBe(Role.STUDENT);
      expect(createArgs.data.password).not.toBe(dto.password);
      expect(createArgs.select).toEqual({
        id: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
      });

      expect(result.user).toEqual(safeUser);
      expect(result.user).not.toHaveProperty('password');
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(jwt.sign).toHaveBeenCalledTimes(2);
    });

    it('never accepts a client-supplied role — always hardcodes Student', async () => {
      prisma.user.create.mockResolvedValue(safeUser);

      await service.register({ ...dto, role: 'ADMIN' } as unknown as RegisterDto);

      const createArgs = prisma.user.create.mock.calls[0][0];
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

    it('rethrows unexpected errors instead of swallowing them', async () => {
      const unexpected = new Error('connection refused');
      prisma.user.create.mockRejectedValue(unexpected);

      await expect(service.register(dto)).rejects.toBe(unexpected);
    });
  });
});
