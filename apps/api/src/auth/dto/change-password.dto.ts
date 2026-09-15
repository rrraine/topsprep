import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  // Same complexity rule as RegisterDto.password.
  @IsString()
  @MinLength(8)
  @MaxLength(72) // bcrypt silently truncates/ignores input beyond 72 bytes
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'newPassword must contain an uppercase letter, a lowercase letter, and a number',
  })
  newPassword!: string;
}
