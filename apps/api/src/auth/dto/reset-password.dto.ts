import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_COMPLEXITY_MESSAGE,
  PASSWORD_COMPLEXITY_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../constants/auth.constant.js';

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
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_COMPLEXITY_PATTERN, { message: `newPassword ${PASSWORD_COMPLEXITY_MESSAGE}` })
  newPassword!: string;
}
