import { Injectable } from '@nestjs/common';
import type {
  CodeExecutionRequest,
  CodeExecutionResult,
  StudentDashboardOverview,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ExecutionService } from '../execution/index.js';

interface StudentModuleStatus {
  module: string;
  ready: boolean;
  authModuleReachable: boolean;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly authService: AuthService,
    private readonly executionService: ExecutionService,
  ) {}

  getModuleStatus(): StudentModuleStatus {
    return {
      module: 'student',
      ready: true,
      authModuleReachable: this.authService.getModuleStatus().ready,
    };
  }

  /**
   * @description Assembles the Student dashboard overview. Every field is the honest empty/zero
   * value the frontend already renders as its own empty state (see
   * `EMPTY_STUDENT_DASHBOARD_OVERVIEW` in `apps/student/lib/dashboard-api.ts`) rather than faked —
   * goal/mission/weekly-progress/streak/competency data all need the `MasteryEstimate`/
   * `PracticeSession`/`Roadmap` tables (DATA-MODEL.md D3/D4), which Phase 1 implementation hasn't
   * shipped yet.
   */
  /**
   * @description Runs a coding submission through the Execution Service (Judge0). Thin
   * pass-through for now — a later ticket adds the real flow (resolve the practice item, use its
   * stored hidden test cases, record the attempt in Progress Sync).
   */
  async runCode(request: CodeExecutionRequest): Promise<CodeExecutionResult> {
    return this.executionService.run(request);
  }

  async getDashboardOverview(): Promise<StudentDashboardOverview> {
    return {
      daysUntilExam: null,
      goal: {
        levelLabel: null,
        currentPoints: 0,
        targetPoints: 0,
        pointsToNextLevel: 0,
      },
      mission: {
        moduleLabel: null,
        isPriority: false,
        description: null,
        reasonText: null,
        activityCount: 0,
        estimatedMinutes: 0,
      },
      weeklyProgress: {
        daysStudied: 0,
        totalDaysInWeek: 7,
        questionsPracticed: 0,
        accuracyPercent: null,
        days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label) => ({ label, active: false })),
      },
      countdown: {
        days: 0,
        hours: 0,
        minutes: 0,
        examDateLabel: null,
        goalLevelLabel: null,
      },
      streak: {
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        heatmap: Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0)),
        hasData: false,
      },
      competencyProfile: {
        modules: [
          { code: 'M1', label: 'Software Dev', percent: null, status: 'none' },
          { code: 'M2', label: 'Data Management', percent: null, status: 'none' },
          { code: 'M3', label: 'Systems & Security', percent: null, status: 'none' },
          { code: 'M4', label: 'IT Business', percent: null, status: 'none' },
        ],
        focusModuleLabel: null,
        strongestModuleLabel: null,
      },
    };
  }
}
