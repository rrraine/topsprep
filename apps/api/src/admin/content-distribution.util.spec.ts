import type { TopicSummary } from '../content-bank/index.js';
import { toContentDistribution } from './content-distribution.util.js';

function topic(id: string, code: string, name: string, itemCount: number): TopicSummary {
  return { id, name, code, itemCount };
}

describe('toContentDistribution', () => {
  it('appends the syllabus code to topic names that repeat, keeping each row unique', () => {
    const rows = toContentDistribution([
      topic('t1', '1.4.1', 'Requirements Management', 3),
      topic('t2', '4.1.1', 'Requirements Management', 2),
      topic('t3', '2.1.1', 'Database Design', 5),
    ]);

    expect(rows).toEqual([
      { id: 't1', topic: 'Requirements Management (1.4.1)', count: 3 },
      { id: 't2', topic: 'Requirements Management (4.1.1)', count: 2 },
      { id: 't3', topic: 'Database Design', count: 5 },
    ]);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('drops topics without published items', () => {
    const rows = toContentDistribution([
      topic('t1', '2.1.1', 'Database Design', 0),
      topic('t2', '2.1.2', 'SQL', 4),
    ]);

    expect(rows).toEqual([{ id: 't2', topic: 'SQL', count: 4 }]);
  });

  it('still labels a repeated name with its code when its twin has no items', () => {
    const rows = toContentDistribution([
      topic('t1', '3.4.1', 'Key Management', 1),
      topic('t2', '3.5.1', 'Key Management', 0),
    ]);

    expect(rows).toEqual([{ id: 't1', topic: 'Key Management (3.4.1)', count: 1 }]);
  });
});
