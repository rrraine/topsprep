import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AiGatewayService } from '../ai-gateway/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { RedisService } from '../redis/index.js';
import { RoadmapService } from './roadmap.service.js';

const entry = (id: string, syllabusOrder: number, areaCode: string, itemCount = 10) => ({
  id,
  code: `code-${id}`,
  name: `Topic ${id}`,
  syllabusOrder,
  areaCode,
  areaName: `${areaCode} Area ${areaCode}`, // seeded names carry their code
  domainCode: 'TECHNOLOGY',
  itemCount,
});

describe('RoadmapService', () => {
  let service: RoadmapService;
  let contentBank: {
    listSyllabusTopicsInOrder: ReturnType<typeof vi.fn>;
    getContentBankTotals: ReturnType<typeof vi.fn>;
  };
  let progressSync: {
    getMasteryEstimates: ReturnType<typeof vi.fn>;
    getAnsweredItemCountsByTopic: ReturnType<typeof vi.fn>;
    getTopicsCompletedToday: ReturnType<typeof vi.fn>;
  };
  let aiGateway: { writeRoadmapReason: ReturnType<typeof vi.fn> };
  let redis: {
    get: ReturnType<typeof vi.fn>;
    setWithTtl: ReturnType<typeof vi.fn>;
    setAndGetPrevious: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    contentBank = {
      listSyllabusTopicsInOrder: vi.fn().mockResolvedValue([
        entry('a', 0, 'M1'),
        entry('b', 1, 'M1'),
        entry('c', 2, 'M2'),
        entry('x', 3, 'X9'), // not a TOPCIT module — must be left out
      ]),
      getContentBankTotals: vi
        .fn()
        .mockResolvedValue({ itemCountByTopicId: new Map(), totalItems: 40, totalPoints: 260 }),
    };
    progressSync = {
      getMasteryEstimates: vi.fn().mockResolvedValue([
        { topicId: 'a', estimate: 0.9, observationCount: 6 },
        { topicId: 'b', estimate: 0.42, observationCount: 3 },
      ]),
      getAnsweredItemCountsByTopic: vi.fn().mockResolvedValue(
        new Map([
          ['a', 6],
          ['b', 3],
        ]),
      ),
      getTopicsCompletedToday: vi.fn().mockResolvedValue(new Set()),
    };
    aiGateway = { writeRoadmapReason: vi.fn().mockResolvedValue('Short AI line.') };
    redis = {
      get: vi.fn().mockResolvedValue(null),
      setWithTtl: vi.fn(),
      setAndGetPrevious: vi.fn().mockResolvedValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoadmapService,
        { provide: ContentBankService, useValue: contentBank },
        { provide: ProgressSyncService, useValue: progressSync },
        { provide: AiGatewayService, useValue: aiGateway },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();
    service = module.get(RoadmapService);
  });

  it('builds the Study Plan overview the student app expects', async () => {
    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: 30,
      studyDaysUntilExam: 30,
      examHasPassed: false,
    });

    expect(plan.priority).toMatchObject({
      topicName: 'Topic b',
      moduleLabel: 'M1 · Area M1',
      competencyPercent: 42,
      recommendedTopicCount: 2,
      estimatedMinutes: 40,
    });
    expect(plan.topics.map((topic) => [topic.id, topic.status, topic.competencyPercent])).toEqual([
      ['b', 'priority', 42],
      ['c', 'priority', null],
      ['a', 'strong', 90],
    ]);
    expect(plan.moduleSummaries).toEqual([
      { code: 'M1', name: 'Area M1', questionsCompleted: 9, questionsTotal: 20 },
      { code: 'M2', name: 'Area M2', questionsCompleted: 0, questionsTotal: 10 },
    ]);
    expect(plan.totalQuestions).toBe(40);
    expect(plan.totalPoints).toBe(260);

    expect(
      plan.todayQueue.map((lesson) => [lesson.id, lesson.domainCode, lesson.completed]),
    ).toEqual([
      ['b', 'M1', false],
      ['c', 'M2', false],
    ]);
    expect(plan.weekdayLessonCount).toBe(2);
    expect(plan.weeklyFocus).toEqual([
      { code: 'M1', label: 'Software Development', minutes: 20 },
      { code: 'M2', label: 'Data Management', minutes: 20 },
      { code: 'M3', label: 'Systems Architecture & Information Security', minutes: 0 },
      { code: 'M4', label: 'IT Business', minutes: 0 },
    ]);
  });

  it('recommends nothing once the exam date has passed', async () => {
    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: 0,
      studyDaysUntilExam: 0,
      examHasPassed: true,
    });

    expect(plan.priority.topicId).toBeNull();
    expect(plan.priority.recommendedTopicCount).toBe(0);
    expect(plan.todayQueue).toEqual([]);
    expect(plan.weekdayLessonCount).toBe(0);
    expect(plan.topics.filter((topic) => topic.status === 'priority')).toHaveLength(0);
  });

  it('allocates more lessons per session when few study days are left and a lot is uncovered', async () => {
    contentBank.listSyllabusTopicsInOrder.mockResolvedValue(
      Array.from({ length: 8 }, (_, index) => entry(`t${index}`, index, 'M1')),
    );
    progressSync.getMasteryEstimates.mockResolvedValue([]);
    progressSync.getAnsweredItemCountsByTopic.mockResolvedValue(new Map());

    // 8 unpracticed topics, 2 study days left (e.g. the student only ticked Tue/Thu as study
    // days) — ceil(8 / 2) = 4 lessons allocated per session, not the usual floor of 3.
    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: 10,
      studyDaysUntilExam: 2,
      examHasPassed: false,
    });

    expect(plan.priority.recommendedTopicCount).toBe(4);
    expect(plan.todayQueue).toHaveLength(4);
  });

  it("marks today's lesson completed once a real Study Area session finished it today", async () => {
    progressSync.getTopicsCompletedToday.mockResolvedValue(new Set(['b']));

    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: 30,
      studyDaysUntilExam: 30,
      examHasPassed: false,
    });

    expect(plan.todayQueue.find((lesson) => lesson.id === 'b')?.completed).toBe(true);
    expect(plan.todayQueue.find((lesson) => lesson.id === 'c')?.completed).toBe(false);
  });

  it('answers with the template line on a cache miss and generates the AI line in the background', async () => {
    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: 30,
      studyDaysUntilExam: 30,
      examHasPassed: false,
    });
    await vi.waitFor(() => expect(redis.setWithTtl).toHaveBeenCalled());

    expect(plan.priority.reasonText).toMatch(/42%.*70%/);
    expect(aiGateway.writeRoadmapReason).toHaveBeenCalledWith(
      expect.objectContaining({ topicName: 'Topic b', estimatePercent: 42, targetPercent: 70 }),
    );
    expect(redis.setWithTtl).toHaveBeenCalledWith(
      expect.stringContaining('roadmap-reason:v1:user_1:b:'),
      'Short AI line.',
      expect.any(Number),
    );
  });

  it('serves the cached AI line once it exists', async () => {
    redis.get.mockResolvedValue('Cached AI line.');

    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: null,
      studyDaysUntilExam: null,
      examHasPassed: false,
    });

    expect(plan.priority.reasonText).toBe('Cached AI line.');
    expect(aiGateway.writeRoadmapReason).not.toHaveBeenCalled();
  });

  it('skips generation while another request holds the lock for the same line', async () => {
    redis.setAndGetPrevious.mockResolvedValue('1');

    await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: null,
      studyDaysUntilExam: null,
      examHasPassed: false,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(aiGateway.writeRoadmapReason).not.toHaveBeenCalled();
  });

  it('still answers with the template when Redis is down', async () => {
    redis.get.mockRejectedValue(new Error('ECONNREFUSED'));

    const plan = await service.buildStudyPlan('user_1', {
      goalCompetencyLevel: 3,
      daysUntilExam: null,
      studyDaysUntilExam: null,
      examHasPassed: false,
    });

    expect(plan.priority.reasonText).toMatch(/Recommended because/);
  });
});
