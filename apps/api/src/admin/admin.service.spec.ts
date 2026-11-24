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

  it("names the account type after an Admin reviewer's role", async () => {
    const reviewer = await authService.findSafeUserById('admin_1');
    authService.findSafeUserById.mockResolvedValue({ ...reviewer, role: 'ADMIN_REVIEWER' });

    const profile = await service.getAdminProfile('reviewer_1');

    expect(profile.account.role).toBe('ADMIN_REVIEWER');
    expect(profile.accountDetails.accountType).toBe('Admin reviewer');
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

describe('AdminService — dashboard overview by role', () => {
  let service: AdminService;
  const authService = {
    getStudentStats: vi.fn(),
    getMonthlyRegistrationCounts: vi.fn(),
    getRecentRegistrations: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    authService.getStudentStats.mockResolvedValue({ totalUsers: 10 });
    authService.getMonthlyRegistrationCounts.mockResolvedValue([
      { monthStart: new Date('2026-11-01T00:00:00Z'), count: 4 },
    ]);
    authService.getRecentRegistrations.mockResolvedValue([
      { id: 's1', email: 'student@example.com', createdAt: new Date('2026-11-20T00:00:00Z') },
    ]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: AuthService, useValue: authService },
        {
          provide: ContentBankService,
          useValue: {
            getContentStats: vi
              .fn()
              .mockResolvedValue({ totalPublished: 100, totalPendingReview: 3 }),
            listTopicsWithItemCounts: vi.fn().mockResolvedValue([]),
            getRecentDraftEvents: vi.fn().mockResolvedValue([
              {
                id: 'd1',
                status: 'PENDING',
                topicName: 'Normalization',
                createdAt: new Date('2026-11-19T00:00:00Z'),
                updatedAt: new Date('2026-11-19T00:00:00Z'),
              },
            ]),
          },
        },
        {
          provide: ProgressSyncService,
          useValue: {
            getPlatformActivity: vi.fn().mockResolvedValue({
              activeStudentsThisWeek: 5,
              studentsWithMastery: 6,
              mockExamsSubmittedThisWeek: 2,
              completedSessions: 20,
              sessionsByDay: [1, 2, 3, 4, 5, 6, 7],
            }),
            getCohortMastery: vi
              .fn()
              .mockResolvedValue({ totalStudents: 6, modules: [], topics: [] }),
          },
        },
      ],
    }).compile();

    service = module.get(AdminService);
  });

  it('gives an Admin student sign-ups, growth and sessions', async () => {
    const overview = await service.getDashboardOverview(Role.ADMIN);

    expect(overview.userGrowth).toEqual([{ label: 'Nov', value: 4 }]);
    expect(overview.weeklySessions).toHaveLength(7);
    expect(overview.recentActivity.map((item) => item.icon)).toEqual(['user', 'content']);
  });

  it('gives an Admin reviewer the question bank, and never a student email', async () => {
    const overview = await service.getDashboardOverview(Role.ADMIN_REVIEWER);

    expect(overview.summary.review.pending).toBe(3);
    expect(overview.summary.questionBank.published).toBe(100);
    expect(overview.recentActivity.map((item) => item.icon)).toEqual(['content']);
    expect(overview.userGrowth).toEqual([]);
    expect(overview.weeklySessions).toEqual([]);
    expect(JSON.stringify(overview)).not.toContain('student@example.com');
    expect(authService.getRecentRegistrations).not.toHaveBeenCalled();
    expect(authService.getMonthlyRegistrationCounts).not.toHaveBeenCalled();
  });
});
