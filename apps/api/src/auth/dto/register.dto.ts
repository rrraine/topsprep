import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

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
}
