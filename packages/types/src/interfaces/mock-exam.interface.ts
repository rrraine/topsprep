import type { CodeTestCase } from './code-execution.interface.js';

export type MockExamQuestionType = 'mcq' | 'short-answer' | 'diagramming' | 'programming';

export interface MockExamMcqOption {
  id: string;
  text: string;
}

export interface MockExamMcqQuestion {
  id: string;
  type: 'mcq';
  prompt: string;
  options: MockExamMcqOption[];
}

export interface MockExamShortAnswerQuestion {
  id: string;
  type: 'short-answer';
  prompt: string;
}

/** `referenceDiagramUrl` seeds `<DiagramCanvasSlot />` once the draw.io embed is wired up. */
export interface MockExamDiagrammingQuestion {
  id: string;
  type: 'diagramming';
  prompt: string;
  referenceDiagramUrl?: string;
}

export interface MockExamProgrammingQuestion {
  id: string;
  type: 'programming';
  prompt: string;
  constraints: string[];
  /** Backend's supported-language keys this item accepts (e.g. `['python', 'java']`). */
  languages: string[];
  /** Starter source keyed by language — falls back to an empty editor if a language has none. */
  starterCodeByLanguage: Record<string, string>;
  testCases: CodeTestCase[];
}

export type MockExamQuestion =
  | MockExamMcqQuestion
  | MockExamShortAnswerQuestion
  | MockExamDiagrammingQuestion
  | MockExamProgrammingQuestion;

export interface MockExamMeta {
  title: string;
  subtitle: string;
  /** Total time budget for the attempt, in seconds — drives the header countdown badge. */
  durationSeconds: number;
}

/** One question's persisted answer. `value` is interpretation-per-type: option id, free text,
 *  draw.io XML, or source code. */
export interface MockExamAnswer {
  value: string;
  /** ISO 8601 timestamp of the last successful autosave, or `null` if never saved. */
  savedAt: string | null;
}

export interface MockExamAttempt {
  id: string;
  meta: MockExamMeta;
  questions: MockExamQuestion[];
  /** Keyed by question id — absent entries are unanswered. */
  answers: Record<string, MockExamAnswer>;
  flaggedQuestionIds: string[];
}
