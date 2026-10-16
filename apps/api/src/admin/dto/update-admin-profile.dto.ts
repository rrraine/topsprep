import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Payload for `PATCH /admin/profile` — mirrors `UpdateAdminProfileRequest`. Every field is
 * independently optional (omitted means untouched). `phoneNumber` is accepted so the Admin
 * client's form posts cleanly, but `User` has no phone column yet, so it isn't stored.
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

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string;
}
