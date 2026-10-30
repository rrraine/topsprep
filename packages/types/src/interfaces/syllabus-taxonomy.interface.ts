/**
 * The full Domain → Section → Subsection → Topic → Subtopic tree (see `schema.prisma`'s doc
 * comment on `Domain`, renamed from `Area`), for the Admin Content Bank's cascading
 * Domain/Section/Subsection/Topic/Subtopic selector. An authored item only ever stores a
 * `topicId` (and optionally a `subtopicId` label) — Domain/Section/Subsection exist here purely
 * so the admin can narrow down to the right Topic, not because the item stores them directly.
 */
export interface SyllabusTaxonomySubtopic {
  id: string;
  name: string;
}

export interface SyllabusTaxonomyTopic {
  id: string;
  name: string;
  subtopics: SyllabusTaxonomySubtopic[];
}

export interface SyllabusTaxonomySubsection {
  id: string;
  name: string;
  topics: SyllabusTaxonomyTopic[];
}

export interface SyllabusTaxonomySection {
  id: string;
  name: string;
  subsections: SyllabusTaxonomySubsection[];
}

export interface SyllabusTaxonomyDomain {
  id: string;
  name: string;
  sections: SyllabusTaxonomySection[];
}
