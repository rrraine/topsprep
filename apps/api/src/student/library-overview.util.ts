import type { LibraryDomain, LibraryOverview, LibrarySection } from '@topsprep/types';
import type { RawLibraryTopic } from '../content-bank/index.js';

export type { RawLibraryTopic };

/** Rounded 0–100 share of `answered` in `total`, or `null` when there are no questions. */
function answeredPct(answered: number, total: number): number | null {
  return total === 0 ? null : Math.round((answered / total) * 100);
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

/** How many Subtopic names a Library card's description lists before collapsing to "+N more". */
const DESCRIPTION_SUBTOPIC_LIMIT = 3;

/**
 * @description A Library card's one-line description, built from the Topic's own Subtopic names
 * (`Covers: A, B, C +2 more`) so no new syllabus copy is written (design rule #4). Empty when the
 * Topic has no Subtopics.
 */
export function topicDescription(subtopicNames: string[]): string {
  if (subtopicNames.length === 0) return '';
  const shown = subtopicNames.slice(0, DESCRIPTION_SUBTOPIC_LIMIT).join(', ');
  const rest = subtopicNames.length - DESCRIPTION_SUBTOPIC_LIMIT;
  return rest > 0 ? `Covers: ${shown} +${rest} more` : `Covers: ${shown}`;
}

/**
 * @description Assembles `GET /student/library`'s response from the raw syllabus-ordered Topic
 * list and this student's responses. Pure — `ContentBankService`/`ProgressSyncService` do the
 * Prisma reads, this just groups and computes rollups, so it's unit-testable without a DB.
 * Every `pct` is how much of that level's questions the student has answered at least once (not
 * their mastery): a Topic's answered ÷ total, and a Section's/Domain's summed over all its
 * questions, so a big topic counts for more than a small one.
 * @param topics - Published-item Topics in syllabus order (Area → Section → Topic), e.g. from
 * `ContentBankService.listLibraryTopics`.
 * @param lastResultByItem - `PracticeItem.id` → the student's most recent `ItemResponse.isCorrect`
 * for that item (latest write wins). An item with an entry has been answered — including a
 * `null` one, a self-assessed answer with no right/wrong.
 */
export function buildLibraryOverview(
  topics: RawLibraryTopic[],
  lastResultByItem: Map<string, boolean | null>,
): LibraryOverview {
  const domainsByCode = new Map<string, LibraryDomain>();
  const sectionsByCode = new Map<string, LibrarySection>();
  const counts = new Map<object, { answered: number; total: number }>();

  function tally(level: object, answered: number, total: number): void {
    const current = counts.get(level) ?? { answered: 0, total: 0 };
    counts.set(level, { answered: current.answered + answered, total: current.total + total });
  }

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

    let section = sectionsByCode.get(topic.sectionCode);
    if (!section) {
      section = {
        id: topic.sectionId,
        num: topic.sectionCode,
        name: sectionDisplayName(topic.sectionCode, topic.sectionName),
        pct: null,
        subtopics: [],
      };
      sectionsByCode.set(topic.sectionCode, section);
      domain.sections.push(section);
    }

    const answered = topic.items.filter((item) => lastResultByItem.has(item.id)).length;
    const total = topic.items.length;
    tally(section, answered, total);
    tally(domain, answered, total);

    section.subtopics.push({
      id: topic.topicId,
      num: topicDisplayNum(topic.topicCode),
      name: topic.topicName,
      desc: topicDescription(topic.subtopicNames),
      pct: answeredPct(answered, total),
      questions: topic.items.map((item, index) => ({
        id: item.id,
        num:
          item.questionCode ??
          `${topicDisplayNum(topic.topicCode)}-${String(index + 1).padStart(2, '0')}`,
        type: item.type,
        text: item.question,
        lastResult: resultFor(lastResultByItem.get(item.id)),
      })),
    });
  }

  const domains = [...domainsByCode.values()];
  for (const domain of domains) {
    for (const section of domain.sections) {
      const sectionCount = counts.get(section);
      section.pct = sectionCount ? answeredPct(sectionCount.answered, sectionCount.total) : null;
    }
    const domainCount = counts.get(domain);
    domain.pct = domainCount ? answeredPct(domainCount.answered, domainCount.total) : null;
  }

  return { domains };
}

function resultFor(isCorrect: boolean | null | undefined): 'none' | 'correct' | 'wrong' {
  if (isCorrect === true) return 'correct';
  if (isCorrect === false) return 'wrong';
  return 'none';
}
