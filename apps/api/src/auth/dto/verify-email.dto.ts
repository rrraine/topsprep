import { IsString, MaxLength, MinLength } from 'class-validator';

export class VerifyEmailDto {
  // Raw verification token is a base64url-encoded 32-byte value (43 chars, no padding — see
  // EmailVerificationService#createVerificationToken). Bounded rather than unbounded, same
  // rationale as ResetPasswordDto.token.
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;
}
