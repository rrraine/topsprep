import type {
  LibraryDomain,
  LibraryOverview,
  LibrarySection,
  LibraryTopicQuestionsPage,
} from '@topsprep/types';
import type { RawLibraryItem, RawLibraryTopic } from '../content-bank/index.js';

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
 * @description `Topic.id` → 0–100 for the Library, counting only topics the student has actually
 * answered a question in (`observationCount > 0`). The pre-assessment seeds every topic with a
 * domain prior at 0 answers; those seeds must not show as Library progress, so a first-time
 * student sees 0% everywhere until they practise.
 */
export function libraryPercentByTopic(
  estimates: Array<{ topicId: string; estimate: number; observationCount: number }>,
): Map<string, number> {
  return new Map(
    estimates
      .filter((estimate) => estimate.observationCount > 0)
      .map((estimate) => [estimate.topicId, Math.round(estimate.estimate * 100)]),
  );
}

/**
 * @description A Topic's display number: its `code` up to the `__` slug separator
 * (`1.1.1__SOFTWARE_REUSE` → `1.1.1`, the number of the Subsection it sits in). A code without
 * a slug is returned as-is.
 */
export function topicDisplayNum(topicCode: string): string {
  return topicCode.split('__')[0] ?? topicCode;
}

/**
 * @description A Section's name without the number the syllabus data repeats in front of it
 * (`1.1 Software Fundamentals` with code `1.1` → `Software Fundamentals`), so screens that show
 * `num` and `name` side by side don't print the number twice.
 */
export function sectionDisplayName(sectionCode: string, sectionName: string): string {
  const prefix = `${sectionCode} `;
  return sectionName.startsWith(prefix) ? sectionName.slice(prefix.length).trim() : sectionName;
}

/**
 * @description A Domain's name without the code the syllabus data repeats in front of it
 * (`M1 Software Development` with code `M1` → `Software Development`), for the same reason as
 * `sectionDisplayName`.
 */
export function domainDisplayName(domainCode: string, domainName: string): string {
  const prefix = `${domainCode} `;
  return domainName.startsWith(prefix) ? domainName.slice(prefix.length).trim() : domainName;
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

  for (const topic of topics) {
    let domain = domainsByCode.get(topic.areaCode);
    if (!domain) {
      domain = {
        code: topic.areaCode,
        name: domainDisplayName(topic.areaCode, topic.areaName),
        pct: null,
        sections: [],
      };
      domainsByCode.set(topic.areaCode, domain);
    }

    let section = sectionsById.get(topic.sectionId);
    if (!section) {
      section = {
        id: topic.sectionId,
        num: topic.sectionCode,
        name: sectionDisplayName(topic.sectionCode, topic.sectionName),
        desc: topic.sectionDescription,
        pct: null,
        subtopics: [],
      };
      sectionsById.set(topic.sectionId, section);
      domain.sections.push(section);
    }

    const pct = masteryPercentByTopic.get(topic.topicId) ?? null;
    const topicNum = topicDisplayNum(topic.topicCode);
    section.subtopics.push({
      id: topic.topicId,
      num: topicNum,
      name: topic.topicName,
      // `Topic` itself still has no description column — this is its parent Subsection's
      // description (Markdown source), the closest real syllabus text available for the
      // Subtopic card (Standards §6.16).
      desc: topic.subsectionDescription,
      pct,
      questions: topic.items.map((item, index) => ({
        id: item.id,
        num: `${topicNum}-${String(index + 1).padStart(2, '0')}`,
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

/**
 * @description Assembles `GET /student/library/topics/:topicId/questions`'s response — one page
 * of `LibraryQuestion`s, numbered the same way `buildLibraryOverview` numbers a Topic's full list
 * (`<topicCode>-NN`), but from this page's absolute offset rather than restarting at 1, so the
 * numbers a student sees stay the same regardless of which page they're on.
 * @param topicCode - The Topic's official syllabus code, from `ContentBankService.listTopicQuestions`.
 * @param page - The 1-based page these `items` came from.
 * @param pageSize - That page's size, to compute each item's absolute position.
 * @param items - This page's raw items, in the same order the full list uses.
 * @param total - Every published item in the Topic, not just this page's.
 * @param lastResultByItem - This student's most recent result for (at least) this page's items.
 */
export function buildLibraryTopicQuestionsPage(
  topicCode: string,
  page: number,
  pageSize: number,
  items: RawLibraryItem[],
  total: number,
  lastResultByItem: Map<string, boolean | null>,
): LibraryTopicQuestionsPage {
  const topicNum = topicDisplayNum(topicCode);
  const offset = (page - 1) * pageSize;
  return {
    items: items.map((item, index) => ({
      id: item.id,
      num: `${topicNum}-${String(offset + index + 1).padStart(2, '0')}`,
      type: item.type,
      text: item.question,
      lastResult: resultFor(lastResultByItem.get(item.id)),
    })),
    total,
  };
}
