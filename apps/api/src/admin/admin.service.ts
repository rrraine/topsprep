import { Injectable } from '@nestjs/common';
import { ReviewStatus } from '@topsprep/db';
import type {
  AdminDashboardOverview,
  ContentBankListResponse,
  DashboardActivityItem,
  SyllabusTaxonomyArea,
  UserManagementListResponse,
  UserManagementRow,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import type { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import type { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import type { ListUsersDto } from './dto/list-users.dto.js';

interface AdminModuleStatus {
  module: string;
  ready: boolean;
}

const RECENT_ACTIVITY_LIMIT = 8;
const RECENT_ACTIVITY_SOURCE_LIMIT = 5;

@Injectable()
export class AdminService {
  constructor(
    private readonly authService: AuthService,
    private readonly contentBankService: ContentBankService,
  ) {}

  getModuleStatus(): AdminModuleStatus {
    return { module: 'admin', ready: true };
  }

  /**
   * @description Assembles the Admin dashboard overview from data that actually exists in the
   * shipped schema. `weeklySessions` stays empty, and `active-this-week` / `mock-exam-questions` /
   * `avg-study-sessions-per-user` / `active-roadmap-users` are omitted entirely rather than
   * faked — none of them are derivable without the `PracticeSession` / `Roadmap` tables
   * (DATA-MODEL.md D4), which Phase 1 implementation hasn't shipped. The frontend already renders
   * its own empty state per KPI/section id when an id has no entry (see
   * `mergeAdminDashboardKpis`/`mergeAdminDashboardQuickStats`), so omission is the correct signal
   * here, not a zero.
   */
  async getDashboardOverview(): Promise<AdminDashboardOverview> {
    const [userStats, contentStats, topics, monthlyRegistrations, recentActivity] =
      await Promise.all([
        this.authService.getStudentStats(),
        this.contentBankService.getContentStats(),
        this.contentBankService.listTopicsWithItemCounts(),
        this.authService.getMonthlyRegistrationCounts(6),
        this.buildRecentActivity(),
      ]);

    return {
      kpis: [
        {
          id: 'total-users',
          label: 'Total Users',
          value: userStats.totalUsers,
          deltaLabel: 'Registered students',
          icon: 'users',
          tone: 'gold',
        },
        {
          id: 'total-questions',
          label: 'Total Questions',
          value: contentStats.totalPublished,
          deltaLabel: 'Published items',
          icon: 'questions',
          tone: 'amber',
        },
        {
          id: 'awaiting-review',
          label: 'Awaiting Review',
          value: contentStats.totalPendingReview,
          deltaLabel: 'Pending drafts',
          icon: 'review',
          tone: 'red',
        },
      ],
      userGrowth: monthlyRegistrations.map((entry) => ({
        // `timeZone: 'UTC'` matches `monthStart`'s UTC-computed boundary (see
        // `getMonthlyRegistrationCounts`) — without it, `toLocaleString` labels in the server's
        // local timezone instead, which can name the wrong month right at a boundary.
        label: entry.monthStart.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        value: entry.count,
      })),
      weeklySessions: [],
      contentDistribution: topics
        .filter((topic) => topic.itemCount > 0)
        .map((topic) => ({ topic: topic.name, count: topic.itemCount })),
      recentActivity,
      quickStats: [
        {
          id: 'content-published',
          label: 'Content Published',
          value: String(contentStats.totalPublished),
          sublabel: 'Live practice items',
          actionLabel: 'View →',
        },
      ],
    };
  }

  async getContentBankItems(query: ListContentBankItemsDto): Promise<ContentBankListResponse> {
    return this.contentBankService.listItems(query);
  }

  async createContentBankItem(input: CreateContentBankItemDto, authorId: string): Promise<void> {
    await this.contentBankService.createItem(input, authorId);
  }

  async getSyllabusTaxonomy(): Promise<SyllabusTaxonomyArea[]> {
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

  /** Merges recent registrations and recent review-queue events into one timestamp-sorted feed. */
  private async buildRecentActivity(): Promise<DashboardActivityItem[]> {
    const [recentUsers, recentDrafts] = await Promise.all([
      this.authService.getRecentRegistrations(RECENT_ACTIVITY_SOURCE_LIMIT),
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
      if (draft.reviewedAt) {
        return {
          id: `draft-reviewed-${draft.id}`,
          icon: 'review',
          title: draft.status === ReviewStatus.APPROVED ? 'Draft approved' : 'Draft rejected',
          subtitle: draft.topicName,
          timestamp: draft.reviewedAt.toISOString(),
        };
      }
      return {
        id: `draft-submitted-${draft.id}`,
        icon: 'content',
        title: 'New draft submitted for review',
        subtitle: draft.topicName,
        timestamp: draft.submittedAt.toISOString(),
      };
    });

    return [...userEvents, ...draftEvents]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, RECENT_ACTIVITY_LIMIT);
  }
}
