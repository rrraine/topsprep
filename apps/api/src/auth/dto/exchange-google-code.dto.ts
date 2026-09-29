import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ExchangeGoogleCodeDto {
  // base64url of 32 random bytes is 43 chars — generous ceiling against an abusive payload, not
  // a precise bound.
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  code!: string;
}
