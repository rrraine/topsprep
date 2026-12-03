import { DIAGRAM_ANSWER_MAX_CHARS, PRACTICAL_CODE_LANGUAGES } from '@topsprep/types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

// The largest answer the exam accepts is a draw.io diagram, which stays under Express's default
// 100kb JSON body limit. Code answers are capped lower (CODE_ANSWER_MAX_CHARS) in
// `MockExamService.saveAnswer`, since only the loaded item knows its type.
const MAX_ANSWER_CHARS = DIAGRAM_ANSWER_MAX_CHARS;

/**
 * Payload for `POST /student/mock-exam/attempts`. `confirmed` must be `true` — the client shows
 * a confirmation (full-length, timed) before starting, and the server refuses a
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
  @IsIn(PRACTICAL_CODE_LANGUAGES)
  language?: string;
}

/** Payload for `PUT /student/mock-exam/attempts/:id/flags/:itemId`. */
export class FlagMockExamItemDto {
  @IsBoolean()
  flagged!: boolean;
}

/** One answer the browser could not save before Submit, sent along with the submit itself. */
export class SubmitMockExamAnswerDto {
  @IsUUID()
  questionId!: string;

  @IsString()
  @MaxLength(MAX_ANSWER_CHARS)
  value!: string;

  /** Coding items only. */
  @IsOptional()
  @IsIn(PRACTICAL_CODE_LANGUAGES)
  language?: string;
}

/**
 * Payload for `POST /student/mock-exam/attempts/:id/submit`. The body is optional: `answers`
 * carries any answers the browser still held unsaved (a bad connection), so the exam can always be
 * submitted and those answers are graded rather than lost or blocking the submit.
 */
export class SubmitMockExamDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SubmitMockExamAnswerDto)
  answers?: SubmitMockExamAnswerDto[];
}
