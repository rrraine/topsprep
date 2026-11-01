import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsString, Min, ValidateNested } from 'class-validator';

class PreAssessmentResponseDto {
  @IsString()
  questionId!: string;

  /** An option id from `GET /student/pre-assessment`, or "idk". Checked against the set by
   *  `PreAssessmentService.grade`. */
  @IsString()
  choice!: string;

  @IsInt()
  @Min(0)
  timeMs!: number;
}

/** Payload for `POST /student/pre-assessment`. Skipped questions are simply absent, so an empty
 *  `responses` array is valid (every question scores 0). */
export class SubmitPreAssessmentDto {
  @IsInt()
  @Min(1)
  version!: number;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PreAssessmentResponseDto)
  responses!: PreAssessmentResponseDto[];
}
