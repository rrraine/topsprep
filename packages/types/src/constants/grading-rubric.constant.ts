import type { RubricQualityLevel } from '../interfaces/item-grading.interface.js';

/** Fixed point values per item type (TOPCIT Question Types spec). Critical Thinking is
 *  admin-set per item instead — `Question.criticalThinkingScore`. */
export const MCQ_POINTS = 5;
export const SHORT_ANSWER_POINTS = 10;
export const DESCRIPTIVE_POINTS = 30;

/** Answer-length cap shown to the student and passed to AI grading as part of the rubric. */
export const DESCRIPTIVE_MAX_WORDS = 450;

/**
 * Credit earned at each quality level, as a fraction of a criterion's points. Spaced in roughly
 * even ~20-25 point steps (0/25/50/80/100) rather than each band's own midpoint, so crossing any
 * one threshold — including the bottom, `incorrect`→`poor` — moves credit by a similar amount; an
 * earlier midpoint-derived version jumped 40 points there while every other step jumped 20.
 */
export const RUBRIC_QUALITY_CREDIT: Record<RubricQualityLevel, number> = {
  excellent: 1,
  satisfactory: 0.8,
  unsatisfactory: 0.5,
  poor: 0.25,
  incorrect: 0,
};

/**
 * Minimum AI match percentage (0–100) needed to reach each quality level — one fixed standard, no
 * per-item leniency pick (`LeniencyLevel` was removed; a redesigned rubric is deferred, see
 * `TO-RESOLVE.md`). Below the `poor` threshold is `incorrect`.
 */
export const RUBRIC_QUALITY_THRESHOLDS: Record<Exclude<RubricQualityLevel, 'incorrect'>, number> = {
  excellent: 90,
  satisfactory: 75,
  unsatisfactory: 50,
  poor: 35,
};

/** One row of a static, system-wide rubric. `weightPercent` across a rubric sums to 100. */
export interface StaticRubricCriterion {
  id: string;
  label: string;
  weightPercent: number;
  levels: Record<RubricQualityLevel, string>;
}

/** Descriptive items (30 pts: 12/9/6/3). Not admin-editable — only the leniency is. */
export const DESCRIPTIVE_RUBRIC: readonly StaticRubricCriterion[] = [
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
      excellent: `Logically ordered, uses correct terminology throughout, and stays within ${DESCRIPTIVE_MAX_WORDS} words.`,
      satisfactory: 'Clear, with minor ordering or wording issues.',
      unsatisfactory: 'Hard to follow in places, or padded with irrelevant content.',
      poor: 'Disorganized, and the main point is hard to locate.',
      incorrect: 'No assessable structure.',
    },
  },
];

/** Practical Playground diagram items (UML / ERD / flowchart drawn in draw.io). The AI sees both
 *  diagrams as Mermaid text, so layout and position are never part of the grade. */
export const DIAGRAM_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'elements-actors',
    label: 'Elements & Actors',
    weightPercent: 35,
    levels: {
      excellent:
        'Every required element (classes, actors, entities, steps) is present, with correct names. Reasonable naming variants count as matches.',
      satisfactory: 'All key elements are present, but one minor element is missing or misnamed.',
      unsatisfactory: 'Several required elements are missing, or one key element is missing.',
      poor: 'Only a few of the required elements appear.',
      incorrect: 'Required elements are absent or unrelated to the scenario.',
    },
  },
  {
    id: 'relationships',
    label: 'Relationships',
    weightPercent: 35,
    levels: {
      excellent:
        'Every required relationship or flow is present, connects the right elements, and has the right direction and multiplicity where it applies.',
      satisfactory:
        'All key relationships are present, with one minor error in direction or label.',
      unsatisfactory: 'Several relationships are missing or connect the wrong elements.',
      poor: 'Most relationships are missing or wrong.',
      incorrect: 'No meaningful relationships between elements.',
    },
  },
  {
    id: 'notation',
    label: 'Notation',
    weightPercent: 15,
    levels: {
      excellent:
        'Uses the correct notation for the diagram type throughout (for example inheritance vs. association vs. composition arrows, actor vs. use case shapes).',
      satisfactory: 'Notation is correct apart from one minor slip.',
      unsatisfactory: 'Several notation errors that change the meaning of the diagram.',
      poor: 'Mostly wrong notation, such as using one arrow type for every relationship.',
      incorrect: 'Notation is not recognizable for this diagram type.',
    },
  },
  {
    id: 'scenario-fit',
    label: 'Scenario Fit',
    weightPercent: 15,
    levels: {
      excellent:
        'The diagram models the scenario in the question fully, with nothing irrelevant added.',
      satisfactory: 'Fits the scenario, with one minor extra or missing detail.',
      unsatisfactory: 'Only partly fits the scenario, or includes notable irrelevant content.',
      poor: 'Loosely related to the scenario.',
      incorrect: 'Does not model the scenario in the question.',
    },
  },
];

/** Practical Playground code items. The AI reads the source only; nothing is executed. */
export const CODE_RUBRIC: readonly StaticRubricCriterion[] = [
  {
    id: 'logic-correctness',
    label: 'Logic & Correctness',
    weightPercent: 40,
    levels: {
      excellent:
        'The logic solves the problem correctly. Any valid approach counts, not only the model answer.',
      satisfactory: 'Correct overall, with one minor logic slip that rarely matters.',
      unsatisfactory: 'The approach is reasonable but has a notable bug or misses a case.',
      poor: 'Mostly incorrect logic, with only a fragment of a working idea.',
      incorrect: 'Does not solve the problem, or is unrelated.',
    },
  },
  {
    id: 'design-structure',
    label: 'Design & Structure',
    weightPercent: 25,
    levels: {
      excellent:
        'Sensible decomposition into functions, classes, or data structures that fit the problem.',
      satisfactory: 'Good structure with one minor design weakness.',
      unsatisfactory: 'Works but is poorly organized or uses a clearly unsuitable data structure.',
      poor: 'Little structure, with everything tangled together.',
      incorrect: 'No assessable structure.',
    },
  },
  {
    id: 'completeness-edge-cases',
    label: 'Completeness & Edge Cases',
    weightPercent: 20,
    levels: {
      excellent: 'Covers every requirement in the prompt and handles the relevant edge cases.',
      satisfactory: 'Covers every requirement but misses one minor edge case.',
      unsatisfactory: 'Omits one requirement or several edge cases.',
      poor: 'Covers only a small part of what was asked.',
      incorrect: 'Covers none of the requirements.',
    },
  },
  {
    id: 'readability',
    label: 'Readability',
    weightPercent: 15,
    levels: {
      excellent: 'Clear, consistent naming and formatting that makes the intent easy to follow.',
      satisfactory: 'Readable, with minor naming or formatting issues.',
      unsatisfactory: 'Hard to follow in places.',
      poor: 'Very hard to follow.',
      incorrect: 'Unreadable.',
    },
  },
];
