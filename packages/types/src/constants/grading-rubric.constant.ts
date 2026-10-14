import type { LeniencyLevel } from '../interfaces/description-item.interface.js';
import type { RubricQualityLevel } from '../interfaces/item-grading.interface.js';

/** Fixed point values per item type (TOPCIT Question Types spec). Performance items are
 *  admin-set per item instead — `CodingContentData.totalScore` / `ContentBankRubric.maxPoints`. */
export const MCQ_POINTS = 5;
export const SHORT_ANSWER_POINTS = 10;
export const DESCRIPTION_POINTS = 30;

/** Answer-length caps shown to the student and passed to AI grading as part of the rubric. */
export const WRITTEN_SHORT_ANSWER_MAX_WORDS = 50;
export const DESCRIPTION_MAX_WORDS = 450;

/** Up to this many aliases per Identification model answer (authoring-UI-enforced). */
export const SHORT_ANSWER_MAX_ALIASES = 7;

/** Share of a Coding item's `totalScore` decided by Judge0 test cases; the rest comes from the
 *  AI-assessed `PROGRAMMING_RUBRIC`. The spec's Programming rubric only adds up to 60% —
 *  test-case correctness is the remaining 40%. */
export const CODING_TEST_CASE_WEIGHT_PERCENT = 40;

/** How many of a Coding item's test cases are shown to the student as worked examples — the rest
 *  stay hidden so a submission can't be hardcoded against them. */
export const CODING_SAMPLE_TEST_CASE_COUNT = 3;

/** Credit earned at each quality level, as a fraction of a criterion's points. */
export const RUBRIC_QUALITY_CREDIT: Record<RubricQualityLevel, number> = {
  excellent: 1,
  satisfactory: 0.85,
  unsatisfactory: 0.7,
  poor: 0.55,
  incorrect: 0,
};

/**
 * Minimum AI match percentage (0–100) needed to reach each quality level, per leniency. Below the
 * `poor` threshold is `incorrect`. From the spec's "Leniency of Grading" table — `strict`'s
 * excellent ("100%, with no imprecision") shares standard's numeric cutoff; the no-imprecision part
 * is enforced through the AI prompt instead.
 */
export const LENIENCY_THRESHOLDS: Record<
  LeniencyLevel,
  Record<Exclude<RubricQualityLevel, 'incorrect'>, number>
> = {
  lenient: { excellent: 90, satisfactory: 75, unsatisfactory: 50, poor: 25 },
  standard: { excellent: 100, satisfactory: 85, unsatisfactory: 65, poor: 40 },
  strict: { excellent: 100, satisfactory: 90, unsatisfactory: 75, poor: 50 },
};

/** One row of a static, system-wide rubric. `weightPercent` across a rubric sums to 100. */
export interface StaticRubricCriterion {
  id: string;
  label: string;
  weightPercent: number;
  levels: Record<RubricQualityLevel, string>;
}

/** Description items (30 pts: 12/9/6/3). Not admin-editable — only the leniency is. */
export const DESCRIPTION_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'conceptual-accuracy',
    label: 'Conceptual Accuracy',
    weightPercent: 40,
    levels: {
      excellent:
        'All concepts, definitions, and terms are correct and precise, with no factual errors.',
      satisfactory:
        "Concepts are correct overall, with one minor imprecision that doesn't change the meaning.",
      unsatisfactory:
        'The core concept is partly correct but has a notable error, or it is confused with a related concept.',
      poor: 'Mostly inaccurate. Correct terms appear, but their meaning is misunderstood.',
      incorrect: 'Factually wrong, irrelevant, or blank.',
    },
  },
  {
    id: 'completeness',
    label: 'Completeness',
    weightPercent: 30,
    levels: {
      excellent: 'Addresses every part of the prompt and every key point in the model answer.',
      satisfactory: 'Addresses every part of the prompt but misses one minor key point.',
      unsatisfactory: 'Omits one required part of the prompt or several key points.',
      poor: 'Covers only a small portion of what was asked.',
      incorrect: 'Addresses none of the required parts.',
    },
  },
  {
    id: 'application-justification',
    label: 'Application & Justification',
    weightPercent: 20,
    levels: {
      excellent:
        "Each claim is backed by a relevant example, comparison, or reason tied to the question's context.",
      satisfactory: 'Mostly supported, but one claim is stated without justification.',
      unsatisfactory: 'Mostly bare assertions. Examples are generic or only loosely related.',
      poor: 'No reasoning beyond restating definitions or the question.',
      incorrect: 'No justification, or the reasoning contradicts the answer.',
    },
  },
  {
    id: 'clarity-organization',
    label: 'Clarity & Organization',
    weightPercent: 10,
    levels: {
      excellent: `Logically ordered, uses correct terminology throughout, and stays within ${DESCRIPTION_MAX_WORDS} words.`,
      satisfactory: 'Clear, with minor ordering or wording issues.',
      unsatisfactory: 'Hard to follow in places, or padded with irrelevant content.',
      poor: 'Disorganized, and the main point is hard to locate.',
      incorrect: 'No assessable structure.',
    },
  },
];

/** Short Answer / Written (10 pts). Graded like Description but against a single criterion — these
 *  answers are 1-2 sentences, not a 450-word essay, so Description's completeness/justification/
 *  clarity split doesn't apply. Leniency is hardcoded 'standard' in the grading service, not
 *  admin-editable per item. */
export const SHORT_ANSWER_WRITTEN_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'correctness',
    label: 'Correctness',
    weightPercent: 100,
    levels: {
      excellent:
        'Covers every key point of the model answer accurately, with no missing or incorrect content.',
      satisfactory: 'Covers the key points with one minor omission or imprecision.',
      unsatisfactory:
        'Captures part of the correct idea but misses an important point or has a notable error.',
      poor: 'Only loosely related to the correct answer; most of the key content is missing or wrong.',
      incorrect: 'Factually wrong, irrelevant, or blank.',
    },
  },
];

/** Coding items' AI-assessed share (60% of `totalScore`; test cases are the other 40%). */
export const PROGRAMMING_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'algorithm-efficiency',
    label: 'Algorithm & Efficiency',
    weightPercent: 20,
    levels: {
      excellent:
        'Uses an appropriate algorithm and data structure and meets the stated complexity or time limits.',
      satisfactory: 'Correct approach, with a minor inefficiency.',
      unsatisfactory:
        'Works but is notably inefficient, e.g. O(n²) where O(n log n) is expected, and would exceed limits on large inputs.',
      poor: 'Unsound logic that only works by coincidence.',
      incorrect: 'No discernible algorithm.',
    },
  },
  {
    id: 'edge-cases',
    label: 'Edge Cases & Error Handling',
    weightPercent: 15,
    levels: {
      excellent:
        'Handles every boundary case: empty input, minimum and maximum values, duplicates, and invalid input as specified.',
      satisfactory: 'Misses one minor edge case.',
      unsatisfactory: 'Misses one important edge case or several minor ones.',
      poor: 'Handles only the happy path.',
      incorrect: 'Fails on normal input.',
    },
  },
  {
    id: 'specification-compliance',
    label: 'Specification Compliance',
    weightPercent: 15,
    levels: {
      excellent:
        'Follows the required language, function signature, I/O format, and constraints exactly (e.g., "no built-in sort").',
      satisfactory: 'One cosmetic deviation, such as whitespace in the output.',
      unsatisfactory:
        'One deviation that would require adjustment, such as a wrong return type or extra output.',
      poor: 'Ignores several requirements.',
      incorrect: 'Solves a different problem.',
    },
  },
  {
    id: 'code-quality',
    label: 'Code Quality',
    weightPercent: 10,
    levels: {
      excellent:
        "Meaningful names, modular structure, no dead code, and comments where the logic isn't obvious.",
      satisfactory: 'Minor readability issues.',
      unsatisfactory: 'Hard to read in places, or contains duplicated logic.',
      poor: 'Very hard to follow.',
      incorrect: 'Unreadable.',
    },
  },
];

/** UML/Diagram items, resolved against the item's admin-set `totalScore` (40–100) — the
 *  DIAGRAMMING table in docs/question_bank/TOPCIT Rubric.md. Not admin-editable, and graded at a
 *  fixed 'standard' leniency. */
export const DIAGRAMMING_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'notation-syntax',
    label: 'Notation & Syntax',
    weightPercent: 20,
    levels: {
      excellent:
        "Uses the correct symbols for the required diagram type (UML class, sequence, or activity; ERD in Chen or Crow's Foot; DFD) and uses them consistently.",
      satisfactory: 'One minor notation slip.',
      unsatisfactory: 'Several notation errors, or notations are mixed.',
      poor: 'Notation is mostly incorrect.',
      incorrect: 'Wrong diagram type, or no diagram.',
    },
  },
  {
    id: 'elements',
    label: 'Elements',
    weightPercent: 30,
    levels: {
      excellent:
        'All required elements (entities, classes, actors, states, processes) are present, correctly named, and have the correct attributes or operations. Nothing extraneous is included.',
      satisfactory: 'One minor element or attribute is missing or misnamed.',
      unsatisfactory: 'A required element is missing, or several attributes are wrong.',
      poor: 'Many elements are missing or wrong.',
      incorrect: 'No relevant elements.',
    },
  },
  {
    id: 'relationships-constraints',
    label: 'Relationships & Constraints',
    weightPercent: 30,
    levels: {
      excellent:
        'Every relationship has the correct type (association, aggregation, composition, inheritance; identifying or non-identifying), multiplicity or cardinality, keys, and flow or message order.',
      satisfactory: 'One minor multiplicity or cardinality error.',
      unsatisfactory: 'Several errors, or one wrong relationship type that changes the meaning.',
      poor: 'Relationships are largely wrong or missing.',
      incorrect: 'No relationships shown.',
    },
  },
  {
    id: 'requirement-coverage',
    label: 'Requirement Coverage',
    weightPercent: 15,
    levels: {
      excellent:
        'Every requirement and business rule in the scenario can be traced to something in the diagram.',
      satisfactory: "One minor rule isn't represented.",
      unsatisfactory: "Several rules aren't represented.",
      poor: 'Only a few rules are represented.',
      incorrect: "None of the scenario's requirements are represented.",
    },
  },
  {
    id: 'layout-readability',
    label: 'Layout & Readability',
    weightPercent: 5,
    levels: {
      excellent: 'Clean layout with no crossing ambiguity, and labels are legible.',
      satisfactory: 'Minor clutter.',
      unsatisfactory: 'Hard to read in places.',
      poor: 'Cluttered enough to obscure meaning.',
      incorrect: 'Unreadable.',
    },
  },
];

/** Case Analysis items — the CASE ANALYSIS table in docs/question_bank/TOPCIT Rubric.md. Unlike the
 *  rubrics above, this is only a starting point: Case Analysis stores its own editable rubric per
 *  item (`ContentBankRubric`), and the question-bank importer seeds every item from this one. */
export const CASE_ANALYSIS_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'problem-identification',
    label: 'Problem Identification',
    weightPercent: 25,
    levels: {
      excellent:
        'Correctly identifies every core issue, its root cause, and the constraints stated in the scenario.',
      satisfactory: 'Identifies the core issues but misses one secondary issue or constraint.',
      unsatisfactory: 'Identifies symptoms but not the root cause, or misses a core issue.',
      poor: 'Misreads the scenario, so most of the identified issues are wrong.',
      incorrect: 'No problem identified, or unrelated to the scenario.',
    },
  },
  {
    id: 'application-concepts',
    label: 'Application of Concepts & Techniques',
    weightPercent: 30,
    levels: {
      excellent:
        'Chooses the right model or technique (e.g., EVM, risk response strategy, normalization, subnetting) and applies it correctly. All calculations are correct and the work is shown.',
      satisfactory:
        "Right technique, with one minor slip in application or calculation that doesn't change the conclusion.",
      unsatisfactory:
        'Right technique, but with errors that change a result. Alternatively, a less suitable technique is applied.',
      poor: 'Wrong technique, or the application is badly flawed.',
      incorrect: 'No technique applied, or completely incorrect.',
    },
  },
  {
    id: 'solution-recommendation',
    label: 'Solution / Recommendation',
    weightPercent: 25,
    levels: {
      excellent:
        "Concrete and feasible. Resolves every identified issue within the scenario's constraints.",
      satisfactory: 'Feasible and resolves the main issues, but one part is vague or incomplete.',
      unsatisfactory:
        'Only partially resolves the issues. The advice is generic rather than tailored to the scenario.',
      poor: "Infeasible, contradicts the scenario's constraints, or barely related.",
      incorrect: 'No solution given.',
    },
  },
  {
    id: 'justification-tradeoffs',
    label: 'Justification & Trade-offs',
    weightPercent: 15,
    levels: {
      excellent: 'Explains why the solution works and weighs alternatives, risks, or trade-offs.',
      satisfactory: 'Clear justification, with trade-offs mentioned only briefly.',
      unsatisfactory: 'Thin justification that considers no alternatives.',
      poor: 'Unsupported assertions only.',
      incorrect: 'No justification.',
    },
  },
  {
    id: 'communication',
    label: 'Communication',
    weightPercent: 5,
    levels: {
      excellent: 'Structured as issue → analysis → recommendation, with precise terminology.',
      satisfactory: 'Clear, with minor structural issues.',
      unsatisfactory: 'Hard to follow in places.',
      poor: 'Disorganized.',
      incorrect: 'No assessable structure.',
    },
  },
];
