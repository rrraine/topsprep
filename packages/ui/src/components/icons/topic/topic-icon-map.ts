/**
 * @description Automatic topic → icon assignment for subtopic/topic badges across the Student app
 * (Study Plan's `StudyPlanLesson`, Dashboard's `FocusAreaItem`). Purely decorative, client-side —
 * no DB column, no Prisma migration, no backend endpoint; resolved from whatever taxonomy name
 * strings a given API response already carries.
 *
 * Icons are Lucide icon *names* (not components), rendered through `@iconify/react`'s `Icon` via
 * `TopicIcon` (`./TopicIcon.tsx`), which resolves `lucide:<name>` from the Lucide collection
 * bundled and registered in `./lucide-registry.ts` — never Iconify's hosted API, so resolving an
 * icon never costs a network request.
 *
 * Resolution order (`resolveTopicIconName`): the topic's own name, then its parent Subsection's
 * name, then its parent Section's name — each optional, since not every caller's data shape
 * carries the full taxonomy chain — falling back to `DEFAULT_TOPIC_ICON` only once every level has
 * been tried and nothing matched.
 */

/** Icon shown when nothing in the name hierarchy matches any rule below. */
export const DEFAULT_TOPIC_ICON = 'book';

/**
 * Ordered keyword → Lucide icon rules, most-specific phrase first. A name is tested against every
 * rule in order and the first match wins, so a specific phrase (e.g. "physical database design")
 * is listed before the generic one it would otherwise be swallowed by (e.g. "database design").
 */
const TOPIC_ICON_KEYWORD_RULES: ReadonlyArray<{ keywords: readonly string[]; icon: string }> = [
  // --- Software engineering & lifecycle (M1) ---
  { keywords: ['test case', 'software testing', 'unit test'], icon: 'bug' },
  { keywords: ['software reuse', 'reverse engineering'], icon: 'recycle' },
  { keywords: ['uml diagram', 'uml'], icon: 'share-2' },
  { keywords: ['algorithm', 'algorithms'], icon: 'workflow' },
  { keywords: ['data structure', 'data structures'], icon: 'layers' },
  // Checked before the generic AI rule below: "data-driven" AI is a more specific M2 concept
  // than the M1 "AI Technologies" subsection, and both phrases can appear in the same name.
  { keywords: ['data-driven artificial intelligence', 'data-driven ai'], icon: 'sparkles' },
  {
    keywords: [
      'deep learning',
      'generative ai',
      'machine learning',
      'artificial intelligence',
      'ai technologies',
      'ai technology',
      'ai solution implementation',
      'ai',
    ],
    icon: 'brain-circuit',
  },
  { keywords: ['requirement', 'requirements'], icon: 'list-checks' },
  {
    keywords: [
      'design pattern',
      'architecture style',
      'cohesion',
      'coupling',
      'object-oriented design',
    ],
    icon: 'component',
  },
  { keywords: ['user interface', 'user experience', 'ui/ux', 'ux design', 'ux'], icon: 'palette' },
  { keywords: ['software design', 'software architecture'], icon: 'pencil-ruler' },
  {
    keywords: ['basic programming', 'application software development', 'software implementation'],
    icon: 'terminal',
  },
  {
    keywords: [
      'programming language',
      'programming languages',
      'programming',
      'development environment',
      'development framework',
      'linux command',
      'shell',
    ],
    icon: 'code',
  },
  { keywords: ['change management', 'configuration management', 'scm'], icon: 'git-branch' },
  // Checked before the generic "maintenance" rule below: the parent subsection's own name
  // ("Software Management and Maintenance") should read as the organizational/process concept,
  // leaving "maintenance" (wrench) for its child topics that are actually about maintenance work.
  { keywords: ['software management'], icon: 'clipboard-list' },
  { keywords: ['maintenance'], icon: 'wrench' },
  { keywords: ['refactoring'], icon: 'refresh-cw' },
  {
    keywords: [
      'open source',
      'open-source',
      'emerging development',
      'development trend',
      'development trends',
    ],
    icon: 'git-fork',
  },
  { keywords: ['lifecycle', 'development methodology', 'software engineering'], icon: 'route' },

  // --- Data management (M2) ---
  { keywords: ['data warehouse', 'etl', 'olap', 'data analytics'], icon: 'bar-chart-3' },
  { keywords: ['big data', 'nosql'], icon: 'database-zap' },
  { keywords: ['normalization', 'denormalization', 'functional dependency'], icon: 'split' },
  { keywords: ['concurrency', 'transaction isolation', 'transaction'], icon: 'clock' },
  {
    keywords: ['database recovery', 'database backup', 'database failure'],
    icon: 'database-backup',
  },
  { keywords: ['relational algebra', 'relational operations'], icon: 'sigma' },
  { keywords: ['sql', 'relational database language'], icon: 'table-properties' },
  { keywords: ['query optimization', 'dynamic sql', 'database query'], icon: 'search' },
  {
    keywords: [
      'data modeling',
      'entities',
      'attributes',
      'er notation',
      'er model',
      'connection trap',
    ],
    icon: 'boxes',
  },
  {
    keywords: ['physical database design', 'index design', 'database view', 'distributed database'],
    icon: 'hard-drive',
  },
  { keywords: ['database quality', 'data standardization', 'data quality'], icon: 'badge-check' },
  {
    keywords: ['database systems', 'dbms', 'three-level architecture', 'data independence'],
    icon: 'server',
  },
  { keywords: ['database types', 'data model', 'data models'], icon: 'layout-grid' },
  { keywords: ['database design', 'database implementation'], icon: 'drafting-compass' },
  { keywords: ['file processing', 'database fundamentals'], icon: 'folder' },
  {
    keywords: ['data fundamentals', 'data processing', 'data, information', 'knowledge'],
    icon: 'binary',
  },
  { keywords: ['database', 'databases'], icon: 'database' },

  // --- Systems architecture & security (M3) ---
  { keywords: ['operating system', 'operating systems', 'storage', 'raid'], icon: 'server-cog' },
  { keywords: ['networking', 'network'], icon: 'network' },
  { keywords: ['cryptography'], icon: 'lock' },
  { keywords: ['access control', 'authentication'], icon: 'key-round' },
  { keywords: ['threat', 'threats', 'defense'], icon: 'shield-x' },
  { keywords: ['security'], icon: 'shield-check' },

  // --- IT business (M4) ---
  { keywords: ['business strategy'], icon: 'target' },
  { keywords: ['cloud'], icon: 'cloud' },
  {
    keywords: ['it service', 'governance', 'enterprise system', 'enterprise systems'],
    icon: 'building',
  },
  {
    keywords: [
      'investment evaluation',
      'intellectual property',
      'compliance',
      'it finance',
      'legal',
    ],
    icon: 'scale',
  },
];

function escapeForRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True if `keyword` appears in `nameLower` as a standalone word/phrase, not merely as a substring
 *  of a larger word — so the keyword `"ai"` matches "AI Technologies" but never "Maintenance" or
 *  "Domain". */
function hasKeyword(nameLower: string, keyword: string): boolean {
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeForRegExp(keyword)}(?:$|[^a-z0-9])`);
  return pattern.test(nameLower);
}

function matchKeywordIcon(name: string | null | undefined): string | null {
  if (!name) return null;
  const lower = name.toLowerCase().trim();
  if (!lower) return null;
  const rule = TOPIC_ICON_KEYWORD_RULES.find((r) =>
    r.keywords.some((keyword) => hasKeyword(lower, keyword)),
  );
  return rule?.icon ?? null;
}

export interface TopicIconNameContext {
  /** The topic/subtopic's own name — checked first. */
  topicName?: string | null;
  /** Its parent Subsection's name — checked if the topic name itself doesn't match anything. */
  subsectionName?: string | null;
  /** Its parent Section's name — checked last, before falling back to `DEFAULT_TOPIC_ICON`. */
  sectionName?: string | null;
}

/**
 * Resolves a Lucide icon name for a topic, falling back through its taxonomy ancestors and
 * finally to `DEFAULT_TOPIC_ICON`. Every field is optional and an unmatched/blank name is skipped
 * rather than erroring — the taxonomy linkage on a given API response isn't guaranteed to be fully
 * populated, so this never throws on partial data.
 */
export function resolveTopicIconName({
  topicName,
  subsectionName,
  sectionName,
}: TopicIconNameContext): string {
  return (
    matchKeywordIcon(topicName) ??
    matchKeywordIcon(subsectionName) ??
    matchKeywordIcon(sectionName) ??
    DEFAULT_TOPIC_ICON
  );
}
