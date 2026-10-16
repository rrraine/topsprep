import { Injectable } from '@nestjs/common';
import { ReviewStatus } from '@topsprep/db';
import type {
  AdminDashboardOverview,
  ContentBankListResponse,
  DashboardActivityItem,
  DashboardTopicDistribution,
  SyllabusTaxonomyArea,
  UserManagementListResponse,
  UserManagementRow,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService, type TopicSummary } from '../content-bank/index.js';
import { ProgressSyncService, startOfStudyWeek } from '../progress-sync/index.js';
import type { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import type { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import type { ListUsersDto } from './dto/list-users.dto.js';

interface AdminModuleStatus {
  module: string;
  ready: boolean;
}

const RECENT_ACTIVITY_LIMIT = 8;
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RECENT_ACTIVITY_SOURCE_LIMIT = 5;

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
   * Sync's aggregate-only `getPlatformActivity` — counts across all students, never one student's
   * data. "This week" is the Monday–Sunday study week (Asia/Manila), the same week the Mock
   * Exam limit and the students' own weekly widgets use. "Users w/ Active Roadmap" counts students
   * with answer-backed mastery estimates, since the roadmap is computed from them on read.
   */
  async getDashboardOverview(): Promise<AdminDashboardOverview> {
    const weekStart = startOfStudyWeek(new Date());
    const [userStats, contentStats, topics, monthlyRegistrations, recentActivity, activity] =
      await Promise.all([
        this.authService.getStudentStats(),
        this.contentBankService.getContentStats(),
        this.contentBankService.listTopicsWithItemCounts(),
        this.authService.getMonthlyRegistrationCounts(6),
        this.buildRecentActivity(),
        this.progressSyncService.getPlatformActivity(weekStart),
      ]);
    const avgSessions =
      userStats.totalUsers > 0 ? activity.completedSessions / userStats.totalUsers : 0;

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
          id: 'active-this-week',
          label: 'Active This Week',
          value: activity.activeStudentsThisWeek,
          deltaLabel: 'Students who practiced since Monday',
          icon: 'active-users',
          tone: 'indigo',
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
      weeklySessions: WEEKDAY_LABELS.map((label, index) => ({
        label,
        value: activity.sessionsByDay[index] ?? 0,
      })),
      contentDistribution: toContentDistribution(topics),
      recentActivity,
      quickStats: [
        {
          id: 'mock-exam-questions',
          label: 'Mock Exam Questions',
          value: String(contentStats.totalPublished),
          sublabel: `In the Mock Exam pool · ${activity.mockExamsSubmittedThisWeek} ${
            activity.mockExamsSubmittedThisWeek === 1 ? 'exam' : 'exams'
          } taken this week`,
          actionLabel: 'View →',
        },
        {
          id: 'avg-study-sessions-per-user',
          label: 'Avg Study Sessions / User',
          value: avgSessions.toFixed(1),
          sublabel: 'Completed sessions per student',
        },
        {
          id: 'active-roadmap-users',
          label: 'Users w/ Active Roadmap',
          value: String(activity.studentsWithMastery),
          sublabel: 'Students with mastery data',
          actionLabel: 'View →',
        },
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

/**
 * @description Content Distribution rows: topics with at least one published item. Topic names
 * repeat across the syllabus (e.g. "Requirements Management" sits in both M1 and M4), so a
 * repeated name gets its syllabus number appended — "Requirements Management (1.4.1)" — to keep
 * the two rows distinguishable. Every topic name is checked, not just the listed ones, so a label
 * doesn't change when its twin gains or loses items.
 */
function toContentDistribution(topics: TopicSummary[]): DashboardTopicDistribution[] {
  const nameCounts = new Map<string, number>();
  for (const topic of topics) nameCounts.set(topic.name, (nameCounts.get(topic.name) ?? 0) + 1);

  return topics
    .filter((topic) => topic.itemCount > 0)
    .map((topic) => ({
      id: topic.id,
      topic:
        (nameCounts.get(topic.name) ?? 0) > 1
          ? `${topic.name} (${topic.code.split('__')[0]})`
          : topic.name,
      count: topic.itemCount,
    }));
}
