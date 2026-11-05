import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
} from 'class-validator';

const SESSION_LENGTH_OPTIONS_MINUTES = [15, 30, 45, 60] as const;

/**
 * Payload for `PATCH /student/profile/study-plan` ("My plan" card's Save — Standards: My plan,
 * v4.1). Every field is independently optional, same "omitted means untouched" convention as
 * `UpdateExamGoalDto`; `targetExamDate: null` explicitly clears it. `studyDays` must keep at least
 * one `true` entry — checked in `StudentService.updateStudyPlan` (a cross-field rule, not
 * something a single-property decorator can express).
 */
export class UpdateStudyPlanDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @IsBoolean({ each: true })
  studyDays?: boolean[];

  @IsOptional()
  @IsIn(SESSION_LENGTH_OPTIONS_MINUTES)
  sessionLengthMinutes?: number;

  @IsOptional()
  @IsDateString()
  targetExamDate?: string | null;
}
