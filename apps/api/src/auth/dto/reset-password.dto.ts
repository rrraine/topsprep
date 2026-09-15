import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  // Raw reset token is a base64url-encoded 32-byte value (43 chars, no padding — see
  // PasswordResetService#createResetToken). Bounded rather than unbounded so a client can't submit
  // an arbitrarily large string as "the token" and force a wasted hash computation.
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;

  // Same complexity rule as RegisterDto.password/ChangePasswordDto.newPassword.
  @IsString()
  @MinLength(8)
  @MaxLength(72) // bcrypt silently truncates/ignores input beyond 72 bytes
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'newPassword must contain an uppercase letter, a lowercase letter, and a number',
  })
  newPassword!: string;
}
