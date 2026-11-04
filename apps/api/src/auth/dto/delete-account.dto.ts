import { IsOptional, IsString } from 'class-validator';

/** Payload for `DELETE /auth/account`. `currentPassword` is required for a password account and
 *  ignored for a Google-only one — see `AuthService.deleteAccount`'s doc comment. */
export class DeleteAccountDto {
  @IsOptional()
  @IsString()
  currentPassword?: string;
}
