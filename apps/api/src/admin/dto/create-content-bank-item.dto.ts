import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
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
  DIAGRAM_ANSWER_MAX_CHARS,
  PRACTICAL_KINDS,
  type PracticalKindValue,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type CriticalThinkingContentData,
  type DescriptiveContentData,
  type PracticeItemContext,
  type RubricQualityLevel,
  type ShortAnswerContentData,
  type StaticRubricCriterion,
} from '@topsprep/types';

const OPTION_MAX_LENGTH = 2_000;

/** Shallow-validated — the per-level text and weight-sum-to-100 rule is enforced server-side in
 *  `buildQuestionChildRows`'s `assertValidRubric`, not duplicated here via decorators. */
class RubricCriterionDto implements StaticRubricCriterion {
  @IsString()
  id!: string;

  @IsString()
  @MaxLength(200)
  label!: string;

  @IsNumber()
  weightPercent!: number;

  @IsObject()
  levels!: Record<RubricQualityLevel, string>;
}

class DescriptiveContentDataDto implements DescriptiveContentData {
  @IsString()
  @MaxLength(10_000)
  modelAnswerText!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RubricCriterionDto)
  rubric?: RubricCriterionDto[];
}

class CriticalThinkingContentDataDto implements CriticalThinkingContentData {
  @IsString()
  @MaxLength(10_000)
  modelAnswerText!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RubricCriterionDto)
  rubric?: RubricCriterionDto[];
}

/**
 * Payload for `POST /admin/content-bank/items`. `shortAnswer` and `context` aren't
 * decorator-validated field-by-field — `ContentBankService.createItem` runtime-checks them by hand
 * before persisting (see `assertValidShortAnswerContentData`/`assertValidContext`) — same trust
 * boundary either way, since this route already requires an admin role (a trusted-caller surface,
 * not a public one).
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

  // --- CSV/XLSX import only (see `CreateContentBankItemInput.importKey`'s doc comment) ---
  @IsOptional()
  @IsString()
  @MaxLength(200)
  importKey?: string;

  @IsIn(CONTENT_BANK_ITEM_TYPES)
  type!: ContentBankItemType;

  @IsIn(CONTENT_BANK_STATUSES)
  status!: ContentBankStatus;

  @IsString()
  @MaxLength(10_000)
  aiExplanationText!: string;

  // Without a decorator the global `whitelist: true` pipe strips this, silently dropping the
  // context block (see class doc comment).
  @IsOptional()
  @IsObject()
  context?: PracticeItemContext | null;

  // --- multiple-choice ---
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(OPTION_MAX_LENGTH, { each: true })
  options?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(OPTION_MAX_LENGTH)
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

  // --- practical (critical-thinking only; cross-field rules are checked in the service) ---
  @IsOptional()
  @IsIn(PRACTICAL_KINDS)
  practicalKind?: PracticalKindValue;

  @IsOptional()
  @IsString()
  @MaxLength(DIAGRAM_ANSWER_MAX_CHARS)
  modelDiagramXml?: string;
}
