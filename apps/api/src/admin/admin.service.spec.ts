import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { AdminService, splitFullName } from './admin.service.js';

describe('splitFullName', () => {
  it('splits on the first space so multi-word surnames stay together', () => {
    expect(splitFullName('Ana Dela Cruz')).toEqual({ firstName: 'Ana', lastName: 'Dela Cruz' });
  });

  it('collapses extra whitespace and handles a single name', () => {
    expect(splitFullName('  Ana   Dela  Cruz ')).toEqual({
      firstName: 'Ana',
      lastName: 'Dela Cruz',
    });
    expect(splitFullName('Ana')).toEqual({ firstName: 'Ana', lastName: '' });
    expect(splitFullName('   ')).toEqual({ firstName: '', lastName: '' });
  });
});

describe('AdminService — own profile', () => {
  let service: AdminService;
  let authService: {
    findSafeUserById: ReturnType<typeof vi.fn>;
    updateProfile: ReturnType<typeof vi.fn>;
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
        goalLevel: null,
        createdAt: new Date('2026-01-15T00:00:00Z'),
        updatedAt: new Date('2026-01-15T00:00:00Z'),
      }),
      updateProfile: vi.fn(),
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
      email: 'admin@example.com',
      role: 'ADMIN',
      phoneNumber: '',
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

  it('stores Full Name as first/last name and passes the email through', async () => {
    await service.updateAdminProfile('admin_1', {
      fullName: 'Maria Clara Santos',
      email: 'maria@example.com',
      phoneNumber: '0917',
    });

    expect(authService.updateProfile).toHaveBeenCalledWith('admin_1', {
      firstName: 'Maria',
      lastName: 'Clara Santos',
      email: 'maria@example.com',
    });
  });

  it('leaves the name untouched when fullName is omitted', async () => {
    await service.updateAdminProfile('admin_1', { email: 'new@example.com' });

    expect(authService.updateProfile).toHaveBeenCalledWith('admin_1', {
      email: 'new@example.com',
    });
  });
});
