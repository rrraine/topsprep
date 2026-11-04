import { ReportProblemType as PrismaReportProblemType } from '@topsprep/db';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/index.js';
import { SupportService } from './support.service.js';

describe('SupportService', () => {
  it('stores a problem report, mapping the kebab-case type to the Prisma enum', async () => {
    const create = vi.fn().mockResolvedValue({});
    const prisma = { reportedProblem: { create } };
    const service = new SupportService(prisma as unknown as PrismaService);

    await service.submitProblemReport('u1', {
      type: 'wrong-answer',
      page: 'Mock Exam',
      description: 'Question M3-3.5.1-004 marked a correct answer wrong.',
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        type: PrismaReportProblemType.WRONG_ANSWER,
        page: 'Mock Exam',
        description: 'Question M3-3.5.1-004 marked a correct answer wrong.',
      },
    });
  });
});
