import { describe, expect, it } from 'vitest';
import { MOCK_EXAM_SUBJECTS } from '@topsprep/types';
import {
  assemblePaper,
  canAssemblePaper,
  scorePaper,
  typeQuotas,
  type PaperCandidate,
  type PaperItemType,
} from './mock-exam-blueprint.util.js';

const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
};

/** `perTopic` items of `type` in each of `topics` topics, for every subject. */
function bank(type: PaperItemType, topics: number, perTopic: number): PaperCandidate[] {
  return MOCK_EXAM_SUBJECTS.flatMap((subject) =>
    Array.from({ length: topics * perTopic }, (_, index) => ({
      id: `${subject.code}-${type}-${index}`,
      topicId: `${subject.code}-topic-${index % topics}`,
      subjectCode: subject.code,
      type,
    })),
  );
}

const none = { MCQ: 0, SHORT_ANSWER: 0, DESCRIPTION: 0, CRITICAL_THINKING: 0 };

describe('typeQuotas', () => {
  it('aims at the official score-weight mix when every type is available', () => {
    const quotas = typeQuotas(21, {
      MCQ: 99,
      SHORT_ANSWER: 99,
      DESCRIPTION: 99,
      CRITICAL_THINKING: 99,
    });

    expect(Object.values(quotas).reduce((sum, value) => sum + value, 0)).toBe(21);
    expect(quotas.MCQ).toBeGreaterThan(quotas.SHORT_ANSWER);
    expect(quotas.DESCRIPTION).toBeGreaterThanOrEqual(1);
    expect(quotas.CRITICAL_THINKING).toBeGreaterThanOrEqual(1);
  });

  it('fills an MCQ-only bank with MCQ', () => {
    expect(typeQuotas(17, { ...none, MCQ: 40 })).toEqual({ ...none, MCQ: 17 });
  });

  it('hands a missing type’s share to the types that exist', () => {
    const quotas = typeQuotas(19, { ...none, MCQ: 40, SHORT_ANSWER: 2 });
    expect(quotas).toEqual({ ...none, MCQ: 17, SHORT_ANSWER: 2 });
  });
});

describe('assemblePaper', () => {
  it('builds the official 75-item paper: M1 21, M2 19, M3 18, M4 17', () => {
    const paper = assemblePaper(bank('MCQ', 5, 10), new Set(), seeded(1));

    expect(paper).toHaveLength(75);
    for (const subject of MOCK_EXAM_SUBJECTS) {
      expect(paper!.filter((slot) => slot.subjectCode === subject.code)).toHaveLength(
        subject.itemCount,
      );
    }
    expect(new Set(paper!.map((slot) => slot.itemId)).size).toBe(75);
  });

  it('spreads each subject across its topics', () => {
    const paper = assemblePaper(bank('MCQ', 7, 10), new Set(), seeded(2))!;
    const m1Topics = new Set(
      paper.filter((slot) => slot.subjectCode === 'M1').map((slot) => slot.itemId.split('-')[2]),
    );
    expect(m1Topics.size).toBeGreaterThan(1);
  });

  it('always puts a fill-in-the-blank code item on the paper when the bank has one', () => {
    const codeBlank: PaperCandidate = {
      id: 'M2-code-blank',
      topicId: 'M2-topic-0',
      subjectCode: 'M2',
      type: 'CRITICAL_THINKING',
      codeBlank: true,
    };
    // 60 MCQ per subject + 60 Critical Thinking: one code item is very unlikely to be picked alone.
    const candidates = [...bank('MCQ', 5, 12), ...bank('CRITICAL_THINKING', 5, 12), codeBlank];

    for (let seed = 1; seed <= 20; seed += 1) {
      const paper = assemblePaper(candidates, new Set(), seeded(seed))!;
      expect(paper).toHaveLength(75);
      expect(paper.filter((slot) => slot.itemId === codeBlank.id)).toHaveLength(1);
      const m2 = paper.filter((slot) => slot.subjectCode === 'M2');
      expect(m2).toHaveLength(19);
      expect(m2.at(-1)!.type).toBe('CRITICAL_THINKING');
      expect(new Set(paper.map((slot) => slot.itemId)).size).toBe(75);
    }
  });

  it('prefers a fill-in-the-blank code item the student has not had before', () => {
    const blanks: PaperCandidate[] = ['a', 'b'].map((suffix) => ({
      id: `M1-code-blank-${suffix}`,
      topicId: 'M1-topic-0',
      subjectCode: 'M1',
      type: 'CRITICAL_THINKING',
      codeBlank: true,
    }));
    const paper = assemblePaper(
      [...bank('MCQ', 5, 12), ...blanks],
      new Set(['M1-code-blank-a']),
      seeded(5),
    )!;
    expect(paper.some((slot) => slot.itemId === 'M1-code-blank-b')).toBe(true);
  });

  it('prefers items the student has not had on an earlier paper', () => {
    const candidates = bank('MCQ', 3, 20);
    const first = assemblePaper(candidates, new Set(), seeded(3))!;
    const second = assemblePaper(candidates, new Set(first.map((slot) => slot.itemId)), seeded(4))!;

    const reused = second.filter((slot) => first.some((prior) => prior.itemId === slot.itemId));
    expect(reused).toHaveLength(0);
  });

  it('orders each subject MCQ → Short Answer → Description → Critical Thinking', () => {
    const paper = assemblePaper(
      [
        ...bank('DESCRIPTION', 2, 3),
        ...bank('MCQ', 3, 10),
        ...bank('SHORT_ANSWER', 2, 3),
        ...bank('CRITICAL_THINKING', 2, 3),
      ],
      new Set(),
      seeded(5),
    )!;
    const m1Types = paper.filter((slot) => slot.subjectCode === 'M1').map((slot) => slot.type);
    const order = ['MCQ', 'SHORT_ANSWER', 'DESCRIPTION', 'CRITICAL_THINKING'];
    const ranks = m1Types.map((type) => order.indexOf(type));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(m1Types).toContain('DESCRIPTION');
    expect(m1Types).toContain('CRITICAL_THINKING');
  });

  it('gives Critical Thinking a slot when the bank holds all four types', () => {
    const paper = assemblePaper(
      [
        ...bank('MCQ', 5, 10),
        ...bank('SHORT_ANSWER', 5, 10),
        ...bank('DESCRIPTION', 5, 10),
        ...bank('CRITICAL_THINKING', 5, 10),
      ],
      new Set(),
      seeded(7),
    )!;
    expect(paper.filter((slot) => slot.type === 'CRITICAL_THINKING').length).toBeGreaterThan(0);
  });

  it('refuses when a subject can’t be filled', () => {
    const thin = bank('MCQ', 1, 10); // 10 per subject < 17–21
    expect(canAssemblePaper(thin)).toBe(false);
    expect(assemblePaper(thin, new Set(), seeded(6))).toBeNull();
  });
});

describe('scorePaper', () => {
  const slot = (subjectCode: string, pointsAwarded: number | null, maxPoints = 5) => ({
    subjectCode,
    maxPoints,
    pointsAwarded,
    ungraded: false,
  });

  it('scales each subject to its official points and maps the total to a TOPCIT level', () => {
    const score = scorePaper([
      ...Array.from({ length: 21 }, () => slot('M1', 5)), // 100% → 365
      ...Array.from({ length: 19 }, (_, index) => slot('M2', index < 10 ? 5 : 0)), // ~53%
      ...Array.from({ length: 18 }, () => slot('M3', null)), // unanswered → 0
      ...Array.from({ length: 17 }, () => slot('M4', 5)), // 100% → 135
    ]);

    const byCode = Object.fromEntries(score.subjects.map((subject) => [subject.code, subject]));
    expect(byCode.M1?.scaledScore).toBe(365);
    expect(byCode.M2?.scaledScore).toBe(Math.round((265 * 10) / 19));
    expect(byCode.M3?.scaledScore).toBe(0);
    expect(byCode.M4?.scaledScore).toBe(135);
    expect(score.projectedScore).toBe(365 + Math.round((265 * 10) / 19) + 135);
    expect(score.readinessLevel).toBe(4); // 639 → 600–799
  });

  it('leaves ungraded items out of the subject scale instead of counting them wrong', () => {
    const score = scorePaper([
      slot('M1', 5),
      { subjectCode: 'M1', maxPoints: 30, pointsAwarded: null, ungraded: true },
    ]);
    expect(score.subjects.find((subject) => subject.code === 'M1')?.percent).toBe(100);
  });

  it('gives level 1 for an empty paper', () => {
    expect(scorePaper([]).readinessLevel).toBe(1);
    expect(scorePaper([]).projectedScore).toBe(0);
  });
});
