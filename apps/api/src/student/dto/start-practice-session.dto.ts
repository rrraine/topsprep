import { SessionMode } from '@topsprep/db';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

/** Payload for `POST /student/practice/sessions`. `topicId` is Study Area-only — omitted for
 * every other mode. */
export class StartPracticeSessionDto {
  @IsEnum(SessionMode)
  mode!: SessionMode;

  @IsOptional()
  @IsUUID()
  topicId?: string;
}
