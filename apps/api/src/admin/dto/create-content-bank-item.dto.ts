import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  CONTENT_BANK_DIFFICULTIES,
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_STATUSES,
  type ContentBankDifficulty,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type DescriptionContentData,
  type LeniencyLevel,
  type PerformanceContentData,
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

// `@IsOptional()` treats both `undefined` and `null` as "skip further validators" — covers a
// client omitting `scenario` entirely as well as explicitly sending `null` for "no scenario".
class DescriptionContentDataDto implements DescriptionContentData {
  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  scenario!: string | null;

  @IsIn(LENIENCY_LEVELS)
  leniencyLevel!: LeniencyLevel;
}

/**
 * Payload for `POST /admin/content-bank/items`. `shortAnswer` (Identification | Written) and
 * `performance` (Coding | UML/Diagram | Case Analysis) aren't decorator-validated field-by-field
 * — Short Answer's two subtypes' shapes (pair/anyPair term matches, alias maps, reasons,
 * misconceptions), Coding's 25-test-case array, and the rubric-graded subtypes' open-ended
 * criteria don't map cleanly onto class-validator's nested-DTO model.
 * `ContentBankService.createItem` runtime-checks both by hand before persisting (see
 * `assertValidShortAnswerContentData`/`assertValidPerformanceContentData`) — same trust boundary
 * either way, since this route already requires the ADMIN role (a trusted-caller surface, not a
 * public one).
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

  @IsOptional()
  @IsUUID()
  subtopicId?: string;

  @IsIn(CONTENT_BANK_ITEM_TYPES)
  type!: ContentBankItemType;

  @IsIn(CONTENT_BANK_DIFFICULTIES)
  difficulty!: ContentBankDifficulty;

  @IsIn(CONTENT_BANK_STATUSES)
  status!: ContentBankStatus;

  @IsString()
  @MaxLength(10_000)
  explanation!: string;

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
  @Type(() => DescriptionContentDataDto)
  description?: DescriptionContentDataDto;

  // --- performance (Coding | UML/Diagram | Case Analysis — see class doc comment) ---
  @IsOptional()
  @IsObject()
  performance?: PerformanceContentData;
}
