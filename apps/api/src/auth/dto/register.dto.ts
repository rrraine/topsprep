import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

// No `role` field, ever — Student registration always hardcodes role server-side
// (docs/ARCHITECTURE.md §"User roles"; PREPCIT-SRS Account Registration use case).
export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72) // bcrypt silently truncates/ignores input beyond 72 bytes
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'password must contain an uppercase letter, a lowercase letter, and a number',
  })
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
