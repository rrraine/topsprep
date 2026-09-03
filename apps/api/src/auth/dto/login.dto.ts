import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

// Deliberately no password complexity/length rules here (unlike RegisterDto) — an
// existing account's password may predate the current policy, and login must still work.
export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
