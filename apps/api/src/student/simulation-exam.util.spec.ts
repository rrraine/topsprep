import type { StudentPracticeItem } from '@topsprep/types';
import { withPaperPoints } from './simulation-exam.util.js';

const item = (content: StudentPracticeItem['content']): StudentPracticeItem => ({
  id: 'i1',
  topicId: 't1',
  topicName: 'Topic',
  domainCode: 'M1',
  domainName: 'Domain',
  question: 'Placeholder?',
  context: null,
  maxPoints: 5,
  content,
});

describe('withPaperPoints', () => {
  it('returns the item unchanged when there is no paper override', () => {
    const original = item({ type: 'multiple-choice', options: ['a'] });

    expect(withPaperPoints(original)).toBe(original);
  });

  it('restates maxPoints without touching content that has no total', () => {
    const result = withPaperPoints(item({ type: 'multiple-choice', options: ['a'] }), 20);

    expect(result.maxPoints).toBe(20);
    expect(result.content).toEqual({ type: 'multiple-choice', options: ['a'] });
  });

  it('also restates the totalScore Critical Thinking items display', () => {
    const result = withPaperPoints(
      item({ type: 'critical-thinking', totalScore: 40 } as StudentPracticeItem['content']),
      80,
    );

    expect(result.maxPoints).toBe(80);
    expect(result.content).toMatchObject({ totalScore: 80 });
  });
});
