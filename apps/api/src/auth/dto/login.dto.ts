import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

// Deliberately no password complexity/length rules here (unlike RegisterDto) — an
// existing account's password may predate the current policy, and login must still work.
export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;

  /** "Remember me": `true` (the default when omitted) keeps the session across a browser restart
   * for the refresh-token lifetime; `false` ends it when the browser closes. */
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
