import type { DashboardTopicDistribution } from '@topsprep/types';
import type { TopicSummary } from '../content-bank/index.js';

/**
 * @description Content Distribution rows: topics with at least one published item. Topic names
 * repeat across the syllabus (e.g. "Requirements Management" sits in both M1 and M4), so a
 * repeated name gets its syllabus number appended — "Requirements Management (1.4.1)" — to keep
 * the two rows distinguishable. Every topic name is checked, not just the listed ones, so a label
 * doesn't change when its twin gains or loses items.
 */
export function toContentDistribution(topics: TopicSummary[]): DashboardTopicDistribution[] {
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
