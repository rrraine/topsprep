import { Injectable } from '@nestjs/common';
import { ReviewStatus, Role } from '@topsprep/db';
import type {
  AdminDashboardOverview,
  AdminProfileOverview,
  ContentBankListResponse,
  DashboardActivityItem,
  NewUserRole,
  SyllabusTaxonomyDomain,
  UserManagementListResponse,
  UserManagementRow,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { ProgressSyncService, startOfStudyWeek } from '../progress-sync/index.js';
import { toContentDistribution } from './content-distribution.util.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import type { ListUsersDto } from './dto/list-users.dto.js';
import type { UpdateAdminProfileDto } from './dto/update-admin-profile.dto.js';

interface AdminModuleStatus {
  module: string;
  ready: boolean;
}

const RECENT_ACTIVITY_LIMIT = 8;
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RECENT_ACTIVITY_SOURCE_LIMIT = 5;

/** Add User modal tab → the `User.role` the new account gets. */
const NEW_USER_ROLE_TO_ROLE: Record<NewUserRole, Role> = {
  student: Role.STUDENT,
  admin: Role.ADMIN,
  'admin-reviewer': Role.ADMIN_REVIEWER,
};

/** Profile page's "Account type" for the roles that can open it. */
const ACCOUNT_TYPE_LABEL: Partial<Record<Role, string>> = {
  [Role.ADMIN]: 'Administrator',
  [Role.ADMIN_REVIEWER]: 'Admin reviewer',
};

const MEMBER_SINCE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

@Injectable()
export class AdminService {
  constructor(
    private readonly authService: AuthService,
    private readonly contentBankService: ContentBankService,
    private readonly progressSyncService: ProgressSyncService,
  ) {}

  getModuleStatus(): AdminModuleStatus {
    return { module: 'admin', ready: true };
  }

  /**
   * @description Assembles the Admin dashboard overview. Practice figures come from Progress
   * Sync's aggregate-only `getPlatformActivity` and `getCohortMastery`: counts and splits across
   * all students, never one student's data. "This week" is the Monday–Sunday study week
   * (Asia/Manila), the same week the Mock Exam limit and the students' own weekly widgets use.
   * "With roadmap" counts students with answer-backed mastery estimates, since the roadmap is
   * computed from them on read. Every published item is eligible for Mock Exam papers, so the
   * Mock Exam pool equals the published count.
   *
   * An Admin reviewer gets a trimmed version: `userGrowth` and `weeklySessions` are empty and
   * `recentActivity` has question-bank events only, so no student's email reaches them.
   * @param role - The viewer's role, from the JWT.
   */
  async getDashboardOverview(role: Role): Promise<AdminDashboardOverview> {
    const isAdmin = role === Role.ADMIN;
    const weekStart = startOfStudyWeek(new Date());
    const [
      userStats,
      contentStats,
      topics,
      monthlyRegistrations,
      recentActivity,
      activity,
      cohortMastery,
    ] = await Promise.all([
      this.authService.getStudentStats(),
      this.contentBankService.getContentStats(),
      this.contentBankService.listTopicsWithItemCounts(),
      isAdmin ? this.authService.getMonthlyRegistrationCounts(6) : [],
      this.buildRecentActivity(isAdmin),
      this.progressSyncService.getPlatformActivity(weekStart),
      this.progressSyncService.getCohortMastery(),
    ]);
    const avgSessionsPerStudent =
      userStats.totalUsers > 0 ? activity.completedSessions / userStats.totalUsers : 0;
    const itemCountByTopic = new Map(topics.map((topic) => [topic.id, topic.itemCount]));

    return {
      summary: {
        students: {
          total: userStats.totalUsers,
          activeThisWeek: activity.activeStudentsThisWeek,
          withRoadmap: activity.studentsWithMastery,
        },
        questionBank: {
          published: contentStats.totalPublished,
          mockExamPool: contentStats.totalPublished,
          mockExamsThisWeek: activity.mockExamsSubmittedThisWeek,
        },
        review: { pending: contentStats.totalPendingReview },
        avgSessionsPerStudent: Math.round(avgSessionsPerStudent * 10) / 10,
      },
      userGrowth: monthlyRegistrations.map((entry) => ({
        // `timeZone: 'UTC'` matches `monthStart`'s UTC-computed boundary (see
        // `getMonthlyRegistrationCounts`) — without it, `toLocaleString` labels in the server's
        // local timezone instead, which can name the wrong month right at a boundary.
        label: entry.monthStart.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        value: entry.count,
      })),
      weeklySessions: isAdmin
        ? WEEKDAY_LABELS.map((label, index) => ({
            label,
            value: activity.sessionsByDay[index] ?? 0,
          }))
        : [],
      contentDistribution: toContentDistribution(topics),
      recentActivity,
      studentMastery: {
        ...cohortMastery,
        topics: cohortMastery.topics.map((topic) => ({
          ...topic,
          itemCount: itemCountByTopic.get(topic.id) ?? 0,
        })),
      },
    };
  }

  async getContentBankItems(query: ListContentBankItemsDto): Promise<ContentBankListResponse> {
    return this.contentBankService.listItems(query);
  }

  async getSyllabusTaxonomy(): Promise<SyllabusTaxonomyDomain[]> {
    return this.contentBankService.listSyllabusTaxonomy();
  }

  /**
   * @description Ends every session the given user holds (Admin forced invalidation). Thin
   * pass-through to `AuthService.revokeAllSessions` — Auth owns the `users` table and the
   * revocation list; Admin just exposes the action to the Admin client.
   * @param userId - The user whose sessions are being invalidated.
   */
  async revokeUserSessions(userId: string): Promise<void> {
    await this.authService.revokeAllSessions(userId);
  }

  /**
   * @description The signed-in Admin's or Admin reviewer's own Profile page. Only identity fields `User` actually
   * stores are real (name, email, member-since); department, last login, 2FA, active
   * sessions, and notification preferences have no backing data yet and return their empty shapes
   * rather than fabricated values — the Admin client already renders those as empty states.
   * @param userId - The authenticated Admin's id (from the JWT, never the request body).
   */
  async getAdminProfile(userId: string): Promise<AdminProfileOverview> {
    const user = await this.authService.findSafeUserById(userId);
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');

    return {
      account: {
        fullName,
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        email: user.email,
        role: user.role,
        department: '',
        avatarInitials: [user.firstName?.[0], user.lastName?.[0]]
          .filter(Boolean)
          .join('')
          .toUpperCase(),
      },
      accountDetails: {
        accountType: ACCOUNT_TYPE_LABEL[user.role] ?? '',
        memberSince: MEMBER_SINCE_FORMATTER.format(user.createdAt),
        lastLogin: '',
      },
      security: { twoFactorEnabled: false, activeSessions: [] },
      notificationPreferences: [],
    };
  }

  /**
   * @description Saves the Admin Profile's Account tab (First Name, Last Name, Email). Reuses
   * `AuthService.updateProfile` — the same write (and 409 on a taken email) as
   * `PATCH /auth/profile`.
   * @param userId - The authenticated Admin's id (from the JWT, never the request body).
   * @param dto - Validated `UpdateAdminProfileDto`.
   */
  async updateAdminProfile(userId: string, dto: UpdateAdminProfileDto): Promise<void> {
    await this.authService.updateProfile(userId, {
      firstName: dto.firstName?.trim(),
      lastName: dto.lastName?.trim(),
      email: dto.email,
    });
  }

  /**
   * @description Creates an account from the Admin's Add User modal via
   * `AuthService.createAccount` — the same hashing and 409-on-taken-email as self-registration,
   * but no session is issued (the Admin stays signed in as themselves). Names and email are
   * trimmed. `studentId`/`yearLevel`/`program` aren't stored: no columns for them yet.
   * @param dto - Validated `CreateUserDto`.
   */
  async createUser(dto: CreateUserDto): Promise<void> {
    await this.authService.createAccount(
      {
        email: dto.email.trim(),
        password: dto.password,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
      },
      NEW_USER_ROLE_TO_ROLE[dto.role],
    );
  }

  async getUsers(query: ListUsersDto): Promise<UserManagementListResponse> {
    const [listResult, stats] = await Promise.all([
      this.authService.listStudents(query),
      this.authService.getStudentStats(),
    ]);

    return {
      users: listResult.users.map((user): UserManagementRow => ({
        id: user.id,
        // No display-name field exists on `User` yet (not modeled in DATA-MODEL.md) — email
        // stands in until a profile-fields ticket adds one.
        name: user.email,
        email: user.email,
        program: '',
        year: '',
        level: null, // no `MasteryEstimate` table yet (DATA-MODEL.md D2's schema isn't shipped)
        isRecentlyActive: false, // no session/last-active tracking yet
        lastActiveLabel: 'Not tracked yet',
      })),
      total: listResult.total,
      stats,
    };
  }

  /**
   * Merges recent registrations and recent review-queue events into one timestamp-sorted feed.
   * Registrations carry student emails, so they're only read when `includeRegistrations` is set.
   */
  private async buildRecentActivity(
    includeRegistrations: boolean,
  ): Promise<DashboardActivityItem[]> {
    const [recentUsers, recentDrafts] = await Promise.all([
      includeRegistrations
        ? this.authService.getRecentRegistrations(RECENT_ACTIVITY_SOURCE_LIMIT)
        : [],
      this.contentBankService.getRecentDraftEvents(RECENT_ACTIVITY_SOURCE_LIMIT),
    ]);

    const userEvents: DashboardActivityItem[] = recentUsers.map((user) => ({
      id: `user-${user.id}`,
      icon: 'user',
      title: 'New student registered',
      subtitle: user.email,
      timestamp: user.createdAt.toISOString(),
    }));

    const draftEvents: DashboardActivityItem[] = recentDrafts.map((draft) => {
      // An APPROVED draft never persists (the row is deleted the moment it's promoted), so
      // REJECTED is the only "reviewed" state left here; `updatedAt` stands in for when that
      // happened, `createdAt` for when it was submitted. The Review queue's Activity tab has the
      // exact history (`question_activities`).
      if (draft.status === ReviewStatus.DRAFT) {
        return {
          id: `draft-saved-${draft.id}`,
          icon: 'content',
          title: 'Draft saved',
          subtitle: draft.topicName,
          timestamp: draft.updatedAt.toISOString(),
        };
      }
      if (draft.status === ReviewStatus.REJECTED) {
        return {
          id: `draft-reviewed-${draft.id}`,
          icon: 'review',
          title: 'Draft rejected',
          subtitle: draft.topicName,
          timestamp: draft.updatedAt.toISOString(),
        };
      }
      return {
        id: `draft-submitted-${draft.id}`,
        icon: 'content',
        title: 'New draft submitted for review',
        subtitle: draft.topicName,
        timestamp: draft.createdAt.toISOString(),
      };
    });

    return [...userEvents, ...draftEvents]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, RECENT_ACTIVITY_LIMIT);
  }
}
