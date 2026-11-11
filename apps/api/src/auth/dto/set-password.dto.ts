import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_COMPLEXITY_MESSAGE,
  PASSWORD_COMPLEXITY_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../constants/auth.constant.js';

/** Payload for `POST /auth/set-password` — a Google-only account adding its first password. */
export class SetPasswordDto {
  // Same complexity rule as RegisterDto.password and ChangePasswordDto.newPassword.
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_COMPLEXITY_PATTERN, { message: `newPassword ${PASSWORD_COMPLEXITY_MESSAGE}` })
  newPassword!: string;
}
