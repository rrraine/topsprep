import { Equals, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

// Matches the largest answer the exam accepts — a draw.io diagram — and stays under Express's
// default 100kb JSON body limit.
const MAX_ANSWER_CHARS = 90_000;
const CODE_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'] as const;

/**
 * Payload for `POST /student/mock-exam/attempts`. `confirmed` must be `true` — the client shows
 * a confirmation (full-length, timed, once a week) before starting, and the server refuses a
 * start that skipped it.
 */
export class StartMockExamDto {
  @Equals(true, { message: 'Confirm before starting the Mock Exam' })
  confirmed!: boolean;
}

/** Payload for `PUT /student/mock-exam/attempts/:id/answers/:itemId`. */
export class SaveMockExamAnswerDto {
  @IsString()
  @MaxLength(MAX_ANSWER_CHARS)
  value!: string;

  /** Coding items only. */
  @IsOptional()
  @IsIn(CODE_LANGUAGES)
  language?: string;
}

/** Payload for `PUT /student/mock-exam/attempts/:id/flags/:itemId`. */
export class FlagMockExamItemDto {
  @IsBoolean()
  flagged!: boolean;
}
