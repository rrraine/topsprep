import { PH_REGION_CODES, SCHOOL_NAME_MAX_LENGTH } from '@topsprep/types';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

// Every field independently optional — same "omitted means untouched" convention as
// UpdateExamGoalDto. Only the fields this schema actually backs (docs/TO-RESOLVE.md #14):
// Student ID/Course/Year & Section stay local-only on the frontend, no backend field exists yet.
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  /** `null` or blank clears it. */
  @IsOptional()
  @IsString()
  @MaxLength(SCHOOL_NAME_MAX_LENGTH)
  school?: string | null;

  /** A `PH_REGIONS` code; `null` clears it. */
  @IsOptional()
  @IsIn(PH_REGION_CODES)
  region?: string | null;
}
