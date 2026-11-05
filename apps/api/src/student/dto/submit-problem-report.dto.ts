import { REPORT_PROBLEM_TYPES, type ReportProblemType } from '@topsprep/types';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

const REPORT_PROBLEM_TYPE_IDS = REPORT_PROBLEM_TYPES.map((entry) => entry.id);

/** Payload for `POST /student/report-problem`. */
export class SubmitProblemReportDto {
  @IsIn(REPORT_PROBLEM_TYPE_IDS)
  type!: ReportProblemType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  page!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;
}
