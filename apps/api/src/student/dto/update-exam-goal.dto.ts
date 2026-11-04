import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Payload for `PATCH /student/profile/exam-goal`. Both fields are independently optional (a
 * partial update) — `targetExamDate: null` explicitly records "haven't decided yet", distinct
 * from omitting the field, which leaves the existing value untouched.
 */
export class UpdateExamGoalDto {
  @IsOptional()
  @IsDateString()
  targetExamDate?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  goalCompetencyLevel?: number;
}
