import { IsEmail } from 'class-validator';

/** Also reused by the public "resend verification email" route (same single-email payload). */
export class RequestPasswordResetDto {
  @IsEmail()
  email!: string;
}
