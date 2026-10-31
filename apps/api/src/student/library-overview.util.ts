import type { LibraryDomain, LibraryOverview, LibrarySection } from '@topsprep/types';
import type { RawLibraryTopic } from '../content-bank/index.js';

export type { RawLibraryTopic };

/**
 * @description Rounds to a 0–100 int, or `null` if none of `values` has a mastery estimate yet —
 * used both for a Topic's own `pct` and for rolling a Section's/Domain's `pct` up from its
 * children. Plain average, not item-count-weighted: good enough for a rollup display, and keeps
 * this testable without also depending on each child's item count.
 */
function averagePct(values: Array<number | null>): number | null {
  const known = values.filter((value): value is number => value !== null);
  if (known.length === 0) return null;
  return Math.round(known.reduce((sum, value) => sum + value, 0) / known.length);
}

/**
 * @description Assembles `GET /student/library`'s response from the raw syllabus-ordered Topic
 * list and this student's mastery/response data. Pure — `ContentBankService`/`ProgressSyncService`
 * do the Prisma reads, this just groups and computes rollups, so it's unit-testable without a DB.
 * @param topics - Published-item Topics in syllabus order (Area → Section → Topic), e.g. from
 * `ContentBankService.listLibraryTopics`.
 * @param masteryPercentByTopic - `Topic.id` → 0–100, from this student's `MasteryEstimate` rows.
 * @param lastResultByItem - `PracticeItem.id` → the student's most recent `ItemResponse.isCorrect`
 * for that item, already resolved to a single value (latest write wins).
 */
export function buildLibraryOverview(
  topics: RawLibraryTopic[],
  masteryPercentByTopic: Map<string, number>,
  lastResultByItem: Map<string, boolean | null>,
): LibraryOverview {
  const domainsByCode = new Map<string, LibraryDomain>();
  const sectionsById = new Map<string, LibrarySection>();
  // 1-based position counters — `Section.code`/`Topic.code` were removed from the schema, so
  // these positions (within their Domain/Section, in the already syllabus-ordered `topics` list)
  // are the display `num` now, not a stable syllabus reference.
  const sectionPositionByDomain = new Map<string, number>();
  const topicPositionBySection = new Map<string, number>();

  for (const topic of topics) {
    let domain = domainsByCode.get(topic.areaCode);
    if (!domain) {
      domain = { code: topic.areaCode, name: topic.areaName, pct: null, sections: [] };
      domainsByCode.set(topic.areaCode, domain);
    }

    let section = sectionsById.get(topic.sectionId);
    if (!section) {
      const sectionPosition = (sectionPositionByDomain.get(topic.areaCode) ?? 0) + 1;
      sectionPositionByDomain.set(topic.areaCode, sectionPosition);
      section = {
        id: topic.sectionId,
        num: String(sectionPosition),
        name: topic.sectionName,
        pct: null,
        subtopics: [],
      };
      sectionsById.set(topic.sectionId, section);
      domain.sections.push(section);
    }

    const topicPosition = (topicPositionBySection.get(topic.sectionId) ?? 0) + 1;
    topicPositionBySection.set(topic.sectionId, topicPosition);

    const pct = masteryPercentByTopic.get(topic.topicId) ?? null;
    section.subtopics.push({
      id: topic.topicId,
      num: String(topicPosition),
      name: topic.topicName,
      // TODO(design): Topic has no description field yet (see library.interface.ts); the
      // Subtopic card's one-line description (Standards §6.16) is left blank until it does.
      desc: '',
      pct,
      questions: topic.items.map((item, index) => ({
        id: item.id,
        num: `${topicPosition}-${String(index + 1).padStart(2, '0')}`,
        type: item.type,
        text: item.question,
        lastResult: resultFor(lastResultByItem.get(item.id)),
      })),
    });
  }

  const domains = [...domainsByCode.values()];
  for (const domain of domains) {
    for (const section of domain.sections) {
      section.pct = averagePct(section.subtopics.map((subtopic) => subtopic.pct));
    }
    domain.pct = averagePct(domain.sections.map((section) => section.pct));
  }

  return { domains };
}

function resultFor(isCorrect: boolean | null | undefined): 'none' | 'correct' | 'wrong' {
  if (isCorrect === true) return 'correct';
  if (isCorrect === false) return 'wrong';
  return 'none';
}
