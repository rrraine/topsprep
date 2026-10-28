import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Payload for `PATCH /admin/profile` — mirrors `UpdateAdminProfileRequest`. Every field is
 * independently optional (omitted means untouched).
 */
export class UpdateAdminProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}
