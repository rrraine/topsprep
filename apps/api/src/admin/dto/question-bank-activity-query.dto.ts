import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  QUESTION_BANK_ACTIVITY_KINDS,
  type QuestionBankActivityKind,
  type QuestionBankActivityQuery,
} from '@topsprep/types';

/** Query params for `GET /admin/question-bank/activity`. */
export class QuestionBankActivityQueryDto implements QuestionBankActivityQuery {
  @IsOptional()
  @IsIn(QUESTION_BANK_ACTIVITY_KINDS)
  kind?: QuestionBankActivityKind;

  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === true || value === 'true')
  @IsBoolean()
  mine?: boolean;

  @IsOptional()
  @IsUUID()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
