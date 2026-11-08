import { Injectable } from '@nestjs/common';
import { ReportProblemType as PrismaReportProblemType } from '@topsprep/db';
import type { ReportProblemPayload, ReportProblemType } from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';

const TYPE_TO_PRISMA: Record<ReportProblemType, PrismaReportProblemType> = {
  bug: PrismaReportProblemType.BUG,
  'wrong-answer': PrismaReportProblemType.WRONG_ANSWER,
  'content-issue': PrismaReportProblemType.CONTENT_ISSUE,
  account: PrismaReportProblemType.ACCOUNT,
  other: PrismaReportProblemType.OTHER,
};

/**
 * @description Internal-only — owns the `reported_problems` table (Account Settings' "Report a
 * problem", S14). No module in CLAUDE.md's backend map owns a support-ticket concern, so this is
 * a new, deliberately minimal module: store-only, no triage workflow or Admin review UI. Revisit
 * if the team ever needs to act on these beyond querying the database directly.
 */
@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async submitProblemReport(userId: string, payload: ReportProblemPayload): Promise<void> {
    await this.prisma.reportedProblem.create({
      data: {
        userId,
        type: TYPE_TO_PRISMA[payload.type],
        page: payload.page,
        description: payload.description,
      },
    });
  }
}
