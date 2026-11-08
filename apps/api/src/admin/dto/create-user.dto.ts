import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { NewUserRole } from '@topsprep/types';
import {
  PASSWORD_COMPLEXITY_MESSAGE,
  PASSWORD_COMPLEXITY_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../auth/index.js';

const NEW_USER_ROLES: NewUserRole[] = ['student', 'admin', 'admin-reviewer'];

/**
 * Payload for `POST /admin/users` — mirrors `CreateUserInput` (the Add User modal). Same
 * email/password/name rules as `RegisterDto`, plus `role`, which is safe to take from the body
 * here only because the route is `@Roles('ADMIN')`: an Admin choosing a new account's role is the
 * feature, unlike self-registration where `role` is never accepted. `studentId`/`yearLevel`/
 * `program` are validated so the form posts cleanly, but `User` has no columns for them yet
 * (docs/TO-RESOLVE.md #14), so they aren't stored.
 */
export class CreateUserDto {
  @IsIn(NEW_USER_ROLES)
  role!: NewUserRole;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_COMPLEXITY_PATTERN, { message: `password ${PASSWORD_COMPLEXITY_MESSAGE}` })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  studentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  yearLevel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  program?: string;
}
