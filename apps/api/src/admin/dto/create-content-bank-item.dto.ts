import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_STATUSES,
  CRITICAL_THINKING_SCORE_TIERS,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type CriticalThinkingContentData,
  type DescriptiveContentData,
  type LeniencyLevel,
  type PracticeMcqOption,
  type ShortAnswerContentData,
} from '@topsprep/types';

const LENIENCY_LEVELS = [
  'lenient',
  'standard',
  'strict',
] as const satisfies readonly LeniencyLevel[];
const OPTION_ID_MAX_LENGTH = 4;

class McqOptionDto implements PracticeMcqOption {
  @IsString()
  @MaxLength(OPTION_ID_MAX_LENGTH)
  id!: string;

  @IsString()
  @MaxLength(2_000)
  text!: string;
}

class DescriptiveContentDataDto implements DescriptiveContentData {
  @IsIn(LENIENCY_LEVELS)
  leniencyLevel!: LeniencyLevel;

  @IsString()
  @MaxLength(10_000)
  modelAnswerText!: string;
}

class CriticalThinkingContentDataDto implements CriticalThinkingContentData {
  @IsIn(LENIENCY_LEVELS)
  leniencyLevel!: LeniencyLevel;

  @IsString()
  @MaxLength(10_000)
  modelAnswerText!: string;
}

/**
 * Payload for `POST /admin/content-bank/items`. `shortAnswer` (Identification | Written) isn't
 * decorator-validated field-by-field — its two subtypes' shapes (required-count/alias arrays vs.
 * a bare model answer) don't map cleanly onto class-validator's nested-DTO model.
 * `ContentBankService.createItem` runtime-checks it by hand before persisting (see
 * `assertValidShortAnswerContentData`) — same trust boundary either way, since this route already
 * requires the ADMIN role (a trusted-caller surface, not a public one).
 */
export class CreateContentBankItemDto implements CreateContentBankItemInput {
  @IsString()
  @MaxLength(4_000)
  question!: string;

  @IsString()
  @MaxLength(200)
  topic!: string;

  @IsOptional()
  @IsUUID()
  topicId?: string;

  @IsIn(CONTENT_BANK_ITEM_TYPES)
  type!: ContentBankItemType;

  @IsIn(CONTENT_BANK_STATUSES)
  status!: ContentBankStatus;

  @IsString()
  @MaxLength(10_000)
  aiExplanationText!: string;

  // --- multiple-choice ---
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => McqOptionDto)
  options?: McqOptionDto[];

  @IsOptional()
  @IsString()
  @MaxLength(OPTION_ID_MAX_LENGTH)
  correctAnswer?: string;

  // --- short-answer (see class doc comment) ---
  @IsOptional()
  @IsObject()
  shortAnswer?: ShortAnswerContentData;

  // --- description ---
  @IsOptional()
  @ValidateNested()
  @Type(() => DescriptiveContentDataDto)
  description?: DescriptiveContentDataDto;

  // --- critical-thinking ---
  @IsOptional()
  @ValidateNested()
  @Type(() => CriticalThinkingContentDataDto)
  criticalThinking?: CriticalThinkingContentDataDto;

  @IsOptional()
  @IsInt()
  @IsIn(CRITICAL_THINKING_SCORE_TIERS)
  criticalThinkingScore?: number;
}
