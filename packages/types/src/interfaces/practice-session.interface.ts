export type PracticeQuestionType = 'mcq' | 'short-answer' | 'diagramming' | 'programming';

/** Student's own self-rating for a question — distinct from the knowledge-tracing mastery
 *  estimate; this is a self-report tag, never compared across students (design rule #1). */
export type PracticeSelfAssessment = 'learning' | 'reviewing' | 'mastered';

/** One entry in a Practice/Zen session's question-nav sidebar — enough to render its numbered
 *  button and item-type dot without loading the full question payload. */
export interface PracticeQuestionNavItem {
  id: string;
  type: PracticeQuestionType;
}

export interface PracticeReviewer {
  name: string;
  subtitle: string;
  /** Avatar initials shown in the Teacher-Reviewed badge, e.g. "PC". */
  initials: string;
}

/**
 * Fields shared by every Study Area/Zen Mode question type — topic/New-topic tagging and the
 * Teacher-Reviewed/reference-lesson feedback metadata. Unlike Mock Exam (design rule #5),
 * Practice/Zen reveals feedback per item. `reviewer` is set only when `isTeacherReviewed` is
 * true. `referenceLessonUrl` links out to the official syllabus source rather than reproducing
 * excerpt text in-app (design rule #4) — omit it if none exists yet.
 */
export interface PracticeQuestionMeta {
  id: string;
  topic: string;
  /** Drives the header's "New" badge and the "Recommended for new topics" reveal-answer hint. */
  isNewTopic: boolean;
  isTeacherReviewed: boolean;
  reviewer: PracticeReviewer | null;
  referenceLessonUrl: string | null;
}

export interface PracticeShortAnswerQuestion extends PracticeQuestionMeta {
  type: 'short-answer';
  prompt: string;
  modelAnswer: string;
  keyPoints: string[];
}

export interface PracticeMcqOption {
  id: string;
  text: string;
}

/**
 * An MCQ item as shown in Study Area/Zen Mode. `explanation` and `wrongOptionReasons` back the
 * feedback panel's "Correct: <letter> — <text>" header, its explanation paragraph, and the "Why
 * the other options are wrong" table — `wrongOptionReasons` is keyed by option id and should omit
 * `correctOptionId`.
 */
export interface PracticeMcqQuestion extends PracticeQuestionMeta {
  type: 'mcq';
  prompt: string;
  options: PracticeMcqOption[];
  correctOptionId: string;
  explanation: string;
  wrongOptionReasons: Record<string, string>;
}

/**
 * Any Study Area/Zen Mode question, regardless of type — a real Zen session mixes these (see the
 * "Item types" sidebar legend). Discriminate on `type` to narrow. Diagramming/Programming variants
 * join this union once those templates exist.
 */
export type PracticeQuestion = PracticeMcqQuestion | PracticeShortAnswerQuestion;
