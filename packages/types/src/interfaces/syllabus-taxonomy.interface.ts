/**
 * The full Domain → Section → Subsection → Topic tree, for the Admin Content Bank's cascading
 * Domain/Section/Subsection/Topic selector. An authored question only ever stores a `topicId` —
 * Domain/Section/Subsection exist here purely so the admin can narrow down to the right Topic,
 * not because the question stores them directly. `Subtopic` was removed as a modeled level.
 */
export interface SyllabusTaxonomyTopic {
  id: string;
  name: string;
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
