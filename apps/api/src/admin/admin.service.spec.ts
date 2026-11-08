import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@topsprep/db';
import { vi } from 'vitest';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { AdminService } from './admin.service.js';

describe('AdminService — own profile', () => {
  let service: AdminService;
  let authService: {
    findSafeUserById: ReturnType<typeof vi.fn>;
    updateProfile: ReturnType<typeof vi.fn>;
    createAccount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authService = {
      findSafeUserById: vi.fn().mockResolvedValue({
        id: 'admin_1',
        email: 'admin@example.com',
        firstName: 'Ana',
        lastName: 'Dela Cruz',
        role: 'ADMIN',
        emailVerifiedAt: null,
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-01-15T00:00:00Z'),
        updatedAt: new Date('2026-01-15T00:00:00Z'),
      }),
      updateProfile: vi.fn(),
      createAccount: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: AuthService, useValue: authService },
        { provide: ContentBankService, useValue: {} },
        { provide: ProgressSyncService, useValue: {} },
      ],
    }).compile();

    service = module.get(AdminService);
  });

  it('returns the real identity fields and empty shapes for everything not stored yet', async () => {
    const profile = await service.getAdminProfile('admin_1');

    expect(profile.account).toEqual({
      fullName: 'Ana Dela Cruz',
      firstName: 'Ana',
      lastName: 'Dela Cruz',
      email: 'admin@example.com',
      role: 'ADMIN',
      department: '',
      avatarInitials: 'AD',
    });
    expect(profile.accountDetails).toEqual({
      accountType: 'Administrator',
      memberSince: 'Jan 15, 2026',
      lastLogin: '',
    });
    expect(profile.security).toEqual({ twoFactorEnabled: false, activeSessions: [] });
    expect(profile.notificationPreferences).toEqual([]);
  });

  it('stores first/last name (trimmed) and email', async () => {
    await service.updateAdminProfile('admin_1', {
      firstName: ' Maria Clara ',
      lastName: 'Santos',
      email: 'maria@example.com',
    });

    expect(authService.updateProfile).toHaveBeenCalledWith('admin_1', {
      firstName: 'Maria Clara',
      lastName: 'Santos',
      email: 'maria@example.com',
    });
  });

  it('leaves the name untouched when first/last name are omitted', async () => {
    await service.updateAdminProfile('admin_1', { email: 'new@example.com' });

    expect(authService.updateProfile).toHaveBeenCalledWith('admin_1', {
      firstName: undefined,
      lastName: undefined,
      email: 'new@example.com',
    });
  });

  it('creates a Student account with trimmed names/email and no stored academic fields', async () => {
    await service.createUser({
      role: 'student',
      firstName: ' Juan ',
      lastName: 'Dela Cruz ',
      email: ' juan@example.com ',
      password: 'Sup3rSecret',
      studentId: '2021-00123',
      program: 'BS Computer Science',
    });

    expect(authService.createAccount).toHaveBeenCalledWith(
      {
        email: 'juan@example.com',
        password: 'Sup3rSecret',
        firstName: 'Juan',
        lastName: 'Dela Cruz',
      },
      Role.STUDENT,
    );
  });

  it('creates an Admin account when the Administrator tab is used', async () => {
    await service.createUser({
      role: 'admin',
      firstName: 'Ana',
      lastName: 'Reyes',
      email: 'ana@example.com',
      password: 'Sup3rSecret',
    });

    expect(authService.createAccount).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ana@example.com' }),
      Role.ADMIN,
    );
  });

  it('creates an Admin reviewer account when the Admin reviewer tab is used', async () => {
    await service.createUser({
      role: 'admin-reviewer',
      firstName: 'Ben',
      lastName: 'Santos',
      email: 'ben@example.com',
      password: 'Sup3rSecret',
    });

    expect(authService.createAccount).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ben@example.com' }),
      Role.ADMIN_REVIEWER,
    );
  });
});
