import { PH_REGION_CODES, SCHOOL_NAME_MAX_LENGTH } from '@topsprep/types';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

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

  /** A suggestion the student picked (or kept) from `GET /student/schools/suggest`. `null` clears
   *  `User.schoolId`. Mutually exclusive with `schoolName` — `AuthService.updateProfile` rejects
   *  both being set. */
  @IsOptional()
  @IsUUID()
  schoolId?: string | null;

  /** Manual/fallback entry when nothing in the suggest list matched — resolved server-side via
   *  `SchoolService.resolveForUser` (exact-canonical reuse, else a new `PENDING` row pending admin
   *  review). `null` clears `User.schoolId`, same as `schoolId`. */
  @IsOptional()
  @IsString()
  @MaxLength(SCHOOL_NAME_MAX_LENGTH)
  schoolName?: string | null;

  /** A `PH_REGIONS` code; `null` clears it. */
  @IsOptional()
  @IsIn(PH_REGION_CODES)
  region?: string | null;
}
