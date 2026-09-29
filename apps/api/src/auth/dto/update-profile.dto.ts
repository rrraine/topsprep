import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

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
}
