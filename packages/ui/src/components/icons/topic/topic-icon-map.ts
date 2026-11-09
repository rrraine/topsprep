import type { IconProps } from '../icon-props';
import {
  BigDataIcon,
  BlueprintIcon,
  BrainIcon,
  BuildIcon,
  BuildingIcon,
  BugIcon,
  ChartBarIcon,
  ChecklistIcon,
  ChessIcon,
  ClipboardOrganizeIcon,
  ClockLockIcon,
  CodeBracketsIcon,
  CpuDiskIcon,
  DataFlowIcon,
  DiskIcon,
  DrawingBoardIcon,
  EngineeringIcon,
  ErDiagramIcon,
  FileCabinetIcon,
  FlowchartIcon,
  LayersIcon,
  LockKeyIcon,
  MagnifyIcon,
  NetworkIcon,
  OpenSourceIcon,
  PaletteIcon,
  RecoveryIcon,
  RecycleIcon,
  RefactorIcon,
  ScaleIcon,
  ServerStackIcon,
  ShieldAlertIcon,
  SparkleDataIcon,
  SplitMergeIcon,
  StackIcon,
  SwapArrowsIcon,
  TerminalIcon,
  VennIcon,
  CheckBadgeIcon,
  WrenchIcon,
} from './TopicConceptIcons';

type TopicIconComponent = React.ComponentType<IconProps>;

/**
 * @description Exact-name lookup, one unique icon per syllabus subtopic (the 40 Subsections
 * currently in `packages/db/src/syllabus-taxonomy.json` — the grain the Study Plan's
 * `StudyPlanTopic.name` and the Dashboard's `FocusAreaItem.name` both carry). Keyed by the
 * lowercased name so a case difference in the data never misses. Checked before the keyword
 * fallback below, since an exact hit is always the more relevant icon than a substring guess.
 */
const EXACT_TOPIC_ICON: Record<string, TopicIconComponent> = {
  'introduction to software engineering': EngineeringIcon,
  'software reuse': RecycleIcon,
  'data structures': StackIcon,
  algorithms: FlowchartIcon,
  'ai technologies': BrainIcon,
  'software requirements analysis': ChecklistIcon,
  'software design': BlueprintIcon,
  'programming languages and development environments': CodeBracketsIcon,
  'software implementation': BuildIcon,
  'software testing': BugIcon,
  'software management and maintenance': ClipboardOrganizeIcon,
  'software change management': SwapArrowsIcon,
  'software maintenance': WrenchIcon,
  'software refactoring': RefactorIcon,
  'open source software and emerging development trends': OpenSourceIcon,
  'data fundamentals': DataFlowIcon,
  'database fundamentals': FileCabinetIcon,
  'understanding database systems': ServerStackIcon,
  'understanding database types': LayersIcon,
  'database design and implementation process': DrawingBoardIcon,
  'data modeling': ErDiagramIcon,
  'normalization and denormalization': SplitMergeIcon,
  'physical database design': DiskIcon,
  'database quality and standardization': CheckBadgeIcon,
  'relational operations (relational algebra)': VennIcon,
  'relational database language (sql)': TerminalIcon,
  'database query applications': MagnifyIcon,
  'concurrency control': ClockLockIcon,
  'database recovery': RecoveryIcon,
  'data analytics fundamentals': ChartBarIcon,
  'big data fundamentals': BigDataIcon,
  'understanding data-driven artificial intelligence': SparkleDataIcon,
  'operating systems & storage': CpuDiskIcon,
  'operating systems and storage': CpuDiskIcon,
  networking: NetworkIcon,
  'cryptography & access control': LockKeyIcon,
  'cryptography and access control': LockKeyIcon,
  'threats & defense': ShieldAlertIcon,
  'threats and defense': ShieldAlertIcon,
  'business strategy': ChessIcon,
  'ux & emerging technology': PaletteIcon,
  'ux and emerging technology': PaletteIcon,
  'it service & enterprise systems': BuildingIcon,
  'it service and enterprise systems': BuildingIcon,
  'it finance & legal': ScaleIcon,
  'it finance and legal': ScaleIcon,
};

/**
 * @description Keyword fallback for names that don't hit `EXACT_TOPIC_ICON` exactly — a later
 * syllabus batch's new topic, or a finer-grained `Topic` name rather than its parent Subsection's
 * (the taxonomy JSON is explicitly partial, see `packages/db/src/syllabus-taxonomy.json`). Order
 * matters: more specific phrases before the generic ones they'd otherwise be swallowed by.
 */
const TOPIC_ICON_KEYWORD_RULES: Array<{ keywords: string[]; icon: TopicIconComponent }> = [
  { keywords: ['software testing', 'test case'], icon: BugIcon },
  { keywords: ['software reuse', 'reverse engineering'], icon: RecycleIcon },
  {
    keywords: ['software engineering', 'lifecycle', 'development methodology'],
    icon: EngineeringIcon,
  },
  { keywords: ['algorithm'], icon: FlowchartIcon },
  { keywords: ['data structures'], icon: StackIcon },
  {
    keywords: ['deep learning', 'generative ai', 'machine learning', 'artificial intelligence'],
    icon: BrainIcon,
  },
  { keywords: ['requirements'], icon: ChecklistIcon },
  {
    keywords: [
      'software design',
      'architecture style',
      'design pattern',
      'ui/ux design',
      'cohesion',
    ],
    icon: BlueprintIcon,
  },
  {
    keywords: ['programming language', 'development environment', 'shell', 'linux command'],
    icon: CodeBracketsIcon,
  },
  { keywords: ['implementation'], icon: BuildIcon },
  { keywords: ['change management'], icon: SwapArrowsIcon },
  { keywords: ['maintenance'], icon: WrenchIcon },
  { keywords: ['refactoring'], icon: RefactorIcon },
  {
    keywords: ['open source', 'open-source', 'emerging development', 'development trends'],
    icon: OpenSourceIcon,
  },
  { keywords: ['data fundamentals', 'data processing', 'data, information'], icon: DataFlowIcon },
  { keywords: ['file processing', 'database fundamentals'], icon: FileCabinetIcon },
  {
    keywords: ['database systems', 'dbms', 'three-level architecture', 'data independence'],
    icon: ServerStackIcon,
  },
  { keywords: ['database types', 'data models'], icon: LayersIcon },
  {
    keywords: ['database design and implementation', 'database design process'],
    icon: DrawingBoardIcon,
  },
  {
    keywords: [
      'data modeling',
      'entities',
      'attributes',
      'relationships',
      'er notation',
      'er model',
    ],
    icon: ErDiagramIcon,
  },
  { keywords: ['normalization', 'denormalization', 'functional dependency'], icon: SplitMergeIcon },
  {
    keywords: ['physical database design', 'index design', 'database view', 'distributed database'],
    icon: DiskIcon,
  },
  { keywords: ['database quality', 'standardization'], icon: CheckBadgeIcon },
  { keywords: ['relational algebra', 'relational operations'], icon: VennIcon },
  { keywords: ['sql', 'relational database language'], icon: TerminalIcon },
  { keywords: ['query optimization', 'dynamic sql', 'database query'], icon: MagnifyIcon },
  { keywords: ['concurrency', 'transaction isolation'], icon: ClockLockIcon },
  { keywords: ['database recovery', 'database backup', 'database failure'], icon: RecoveryIcon },
  { keywords: ['data analytics', 'data warehouse', 'etl', 'olap'], icon: ChartBarIcon },
  { keywords: ['big data', 'nosql'], icon: BigDataIcon },
  { keywords: ['data-driven artificial intelligence', 'data-driven ai'], icon: SparkleDataIcon },
  { keywords: ['operating system', 'storage', 'raid'], icon: CpuDiskIcon },
  { keywords: ['networking'], icon: NetworkIcon },
  { keywords: ['cryptography', 'access control', 'authentication'], icon: LockKeyIcon },
  { keywords: ['threat', 'defense'], icon: ShieldAlertIcon },
  { keywords: ['business strategy'], icon: ChessIcon },
  { keywords: ['ux design', 'emerging technology', 'cloud'], icon: PaletteIcon },
  { keywords: ['it service', 'governance', 'enterprise systems'], icon: BuildingIcon },
  {
    keywords: ['investment evaluation', 'intellectual property', 'compliance', 'finance', 'legal'],
    icon: ScaleIcon,
  },
  {
    keywords: ['management and maintenance', 'configuration management', 'scm'],
    icon: ClipboardOrganizeIcon,
  },
];

/**
 * @description Picks the concept icon for a subtopic/topic's name: an exact match first (every
 * current syllabus Subsection has one, see `EXACT_TOPIC_ICON`), then the best keyword match, then
 * `fallback` (the parent domain's icon) if nothing hits at all — e.g. for a new topic added by a
 * later syllabus batch before this table is extended for it.
 */
export function getTopicIcon(name: string, fallback: TopicIconComponent): TopicIconComponent {
  const lower = name.toLowerCase().trim();
  const exact = EXACT_TOPIC_ICON[lower];
  if (exact) return exact;
  const match = TOPIC_ICON_KEYWORD_RULES.find((rule) =>
    rule.keywords.some((keyword) => lower.includes(keyword)),
  );
  return match?.icon ?? fallback;
}
