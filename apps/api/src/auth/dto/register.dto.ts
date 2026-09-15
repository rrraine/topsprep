import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_COMPLEXITY_MESSAGE,
  PASSWORD_COMPLEXITY_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../constants/auth.constant.js';

// No `role` field, ever — Student registration always hardcodes role server-side
// (docs/ARCHITECTURE.md §"User roles"; PREPCIT-SRS Account Registration use case).
export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_COMPLEXITY_PATTERN, { message: `password ${PASSWORD_COMPLEXITY_MESSAGE}` })
  password!: string;

  // Optional — the sign-up form splits its single "Full Name" field into these client-side
  // (docs/TO-RESOLVE.md #14) and a student can always fill them in later via the Profile page.
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;
}
