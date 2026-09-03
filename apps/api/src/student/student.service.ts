import { Injectable } from '@nestjs/common';
import type { StudentDashboardOverview } from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';

interface StudentModuleStatus {
  module: string;
  ready: boolean;
  authModuleReachable: boolean;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly authService: AuthService,
    private readonly contentBankService: ContentBankService,
  ) {}

  getModuleStatus(): StudentModuleStatus {
    return {
      module: 'student',
      ready: true,
      authModuleReachable: this.authService.getModuleStatus().ready,
    };
  }

  /**
   * @description Assembles the Student dashboard overview from data that actually exists in the
   * shipped schema: the student's own safe profile, plus the syllabus domain/topic taxonomy with
   * published-item counts (never draft items — design rule #3). `roadmapAvailable` and
   * `knowledgeMapAvailable` are always `false` for now — see `StudentDashboardOverview`'s doc
   * comment for why, and for what the frontend should render instead.
   * @param userId - The authenticated student's id, from the verified access token.
   */
  async getDashboardOverview(userId: string): Promise<StudentDashboardOverview> {
    const [user, domains, topics] = await Promise.all([
      this.authService.findSafeUserById(userId),
      this.contentBankService.listDomains(),
      this.contentBankService.listTopicsWithItemCounts(),
    ]);

    return {
      user,
      domains,
      topics,
      roadmapAvailable: false,
      knowledgeMapAvailable: false,
    };
  }
}
