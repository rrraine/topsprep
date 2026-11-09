import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { buildPreAssessmentFixture } from './pre-assessment.fixture.js';
import { PreAssessmentService } from './pre-assessment.service.js';
import type { AppConfigService } from '../../config/index.js';

function serviceWith(options: { isProduction: boolean; pending?: boolean }): PreAssessmentService {
  const service = new PreAssessmentService({
    isProduction: options.isProduction,
  } as AppConfigService);
  const file = buildPreAssessmentFixture();
  if (options.pending) file.items[0]!.reviewStatus = 'pending_review';
  service.load(file);
  return service;
}

/** Returns what `fn` throws; fails the test if nothing is thrown. */
function thrownBy(fn: () => unknown): unknown {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeDefined();
  return caught;
}

describe('PreAssessmentService.getStudentView', () => {
  it('never exposes answers or explanations', () => {
    const view = serviceWith({ isProduction: false }).getStudentView('user-1');
    const json = JSON.stringify(view);

    expect(json).not.toContain('correctIndex');
    expect(json).not.toContain('explanation');
    expect(view.questions).toHaveLength(20);
    expect(view.questions[0]).toEqual({
      id: expect.any(String),
      domain: expect.stringMatching(/^M[1-4]$/),
      points: expect.any(Number),
      stem: expect.any(String),
      code: null,
      diagram: null,
      options: expect.arrayContaining([{ id: '1', text: 'Bravo' }]),
    });
  });

  it('shuffles per student but stays stable for the same student', () => {
    const service = serviceWith({ isProduction: false });
    const order = (userId: string): string =>
      service
        .getStudentView(userId)
        .questions.map((question) => question.id)
        .join(',');

    expect(order('user-1')).toBe(order('user-1'));
    const orders = new Set(['user-1', 'user-2', 'user-3', 'user-4', 'user-5'].map(order));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('keeps option ids as original indexes after shuffling', () => {
    const view = serviceWith({ isProduction: false }).getStudentView('user-7');
    for (const question of view.questions) {
      expect([...question.options.map((option) => option.id)].sort()).toEqual(['0', '1', '2', '3']);
    }
  });

  it('serves pending items outside production, flagged as unreviewed', () => {
    expect(serviceWith({ isProduction: false, pending: true }).getStudentView('u').unreviewed).toBe(
      true,
    );
    expect(serviceWith({ isProduction: false }).getStudentView('u').unreviewed).toBe(false);
  });

  it('refuses pending items in production', () => {
    const service = serviceWith({ isProduction: true, pending: true });
    expect(() => service.getStudentView('u')).toThrow(ServiceUnavailableException);
    expect(
      (thrownBy(() => service.getStudentView('u')) as ServiceUnavailableException).getResponse(),
    ).toMatchObject({ code: 'PRE_ASSESSMENT_NOT_REVIEWED' });
    expect(serviceWith({ isProduction: true }).getStudentView('u').unreviewed).toBe(false);
  });
});

describe('PreAssessmentService.grade', () => {
  it('scores right, wrong, idk and skipped, per domain', () => {
    const service = serviceWith({ isProduction: false });

    const graded = service.grade(1, [
      { questionId: 'dx-t-m1-1', choice: '1', timeMs: 4000 }, // right, easy (3)
      { questionId: 'dx-t-m1-5', choice: '1', timeMs: 9000 }, // right, hard (7)
      { questionId: 'dx-t-m1-2', choice: '0', timeMs: 2000 }, // wrong
      { questionId: 'dx-t-m2-1', choice: 'idk', timeMs: 1000 }, // idk
    ]);

    expect(graded.domains).toEqual([
      { code: 'M1', earned: 10, possible: 25 },
      { code: 'M2', earned: 0, possible: 25 },
      { code: 'M3', earned: 0, possible: 25 },
      { code: 'M4', earned: 0, possible: 25 },
    ]);
    expect(graded.totalEarned).toBe(10);
    expect(graded.totalPossible).toBe(100);
    expect(graded.responses).toHaveLength(20);
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m1-1')).toEqual({
      questionId: 'dx-t-m1-1',
      choice: 1,
      timeMs: 4000,
      earned: 3,
      points: 3,
      module: 'M1',
      topicName: 'Fixture Topic',
    });
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m2-1')?.choice).toBe('idk');
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m3-1')).toEqual({
      questionId: 'dx-t-m3-1',
      choice: null,
      timeMs: 0,
      earned: 0,
      points: 3,
      module: 'M3',
      topicName: 'Fixture Topic',
    });
  });

  it('accepts an all-skipped submission', () => {
    const graded = serviceWith({ isProduction: false }).grade(1, []);

    expect(graded.totalEarned).toBe(0);
    expect(graded.domains.every((domain) => domain.earned === 0 && domain.possible === 25)).toBe(
      true,
    );
  });

  it('rejects a stale version with PRE_ASSESSMENT_VERSION_CHANGED', () => {
    const service = serviceWith({ isProduction: false });

    expect(() => service.grade(2, [])).toThrow(ConflictException);
    expect(thrownBy(() => service.grade(2, []))).toMatchObject({
      getResponse: expect.any(Function),
    });
    expect((thrownBy(() => service.grade(2, [])) as ConflictException).getResponse()).toMatchObject(
      { code: 'PRE_ASSESSMENT_VERSION_CHANGED' },
    );
  });

  it('refuses to grade pending items in production', () => {
    const service = serviceWith({ isProduction: true, pending: true });

    expect(() => service.grade(1, [])).toThrow(ServiceUnavailableException);
    expect(
      (thrownBy(() => service.grade(1, [])) as ServiceUnavailableException).getResponse(),
    ).toMatchObject({ code: 'PRE_ASSESSMENT_NOT_REVIEWED' });
  });

  it.each([
    ['an unknown question', [{ questionId: 'nope', choice: '1', timeMs: 0 }]],
    [
      'a duplicate question',
      [
        { questionId: 'dx-t-m1-1', choice: '1', timeMs: 0 },
        { questionId: 'dx-t-m1-1', choice: '2', timeMs: 0 },
      ],
    ],
    ['an option that does not exist', [{ questionId: 'dx-t-m1-1', choice: '9', timeMs: 0 }]],
    ['a non-numeric choice', [{ questionId: 'dx-t-m1-1', choice: 'b', timeMs: 0 }]],
    ['a negative time', [{ questionId: 'dx-t-m1-1', choice: '1', timeMs: -1 }]],
  ])('rejects %s', (_label, responses) => {
    expect(() => serviceWith({ isProduction: false }).grade(1, responses)).toThrow(
      BadRequestException,
    );
  });

  it('accepts a very long time on one question (tab left open)', () => {
    const graded = serviceWith({ isProduction: false }).grade(1, [
      { questionId: 'dx-t-m1-1', choice: '1', timeMs: 86_400_000 },
    ]);
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m1-1')?.timeMs).toBe(86_400_000);
  });
});

describe('PreAssessmentService.buildReview', () => {
  function gradedFor(service: PreAssessmentService) {
    return service.grade(1, [
      { questionId: 'dx-t-m1-1', choice: '1', timeMs: 4000 }, // right
      { questionId: 'dx-t-m1-2', choice: '0', timeMs: 2000 }, // wrong
      { questionId: 'dx-t-m2-1', choice: 'idk', timeMs: 1000 }, // idk
    ]).responses;
  }

  it('returns every question in the order the student saw, with answer key and outcome', () => {
    const service = serviceWith({ isProduction: false });
    const review = service.buildReview('user-1', 1, gradedFor(service));
    const seen = service.getStudentView('user-1').questions;

    expect(review.map((question) => question.id)).toEqual(seen.map((question) => question.id));
    expect(review.map((question) => question.number)).toEqual(seen.map((_, index) => index + 1));
    expect(review[0]!.options).toEqual(seen[0]!.options);

    const byId = new Map(review.map((question) => [question.id, question]));
    expect(byId.get('dx-t-m1-1')).toMatchObject({
      outcome: 'correct',
      chosenOptionId: '1',
      correctOptionId: '1',
      earned: 3,
      explanation: expect.any(String),
    });
    expect(byId.get('dx-t-m1-2')).toMatchObject({
      outcome: 'wrong',
      chosenOptionId: '0',
      earned: 0,
    });
    expect(byId.get('dx-t-m2-1')).toMatchObject({ outcome: 'idk', chosenOptionId: null });
    expect(byId.get('dx-t-m3-1')).toMatchObject({ outcome: 'skipped', chosenOptionId: null });
  });

  it('leaves out questions the student never received', () => {
    const service = serviceWith({ isProduction: false });
    const responses = gradedFor(service).filter((response) => response.questionId !== 'dx-t-m4-1');

    const review = service.buildReview('user-1', 1, responses);

    expect(review).toHaveLength(19);
    expect(review.some((question) => question.id === 'dx-t-m4-1')).toBe(false);
    expect(review.map((question) => question.number)).toEqual(review.map((_, index) => index + 1));
  });

  it('is available in production even while items are pending review', () => {
    const service = serviceWith({ isProduction: true, pending: true });
    const responses = serviceWith({ isProduction: false }).grade(1, []).responses;

    expect(service.buildReview('user-1', 1, responses)).toHaveLength(20);
  });
});
