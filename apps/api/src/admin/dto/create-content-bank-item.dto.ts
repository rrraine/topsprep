import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CODING_TEST_CASE_COUNT,
  CONTENT_BANK_DIFFICULTIES,
  CONTENT_BANK_ITEM_TYPES,
  CONTENT_BANK_STATUSES,
  MAX_CODING_TOTAL_SCORE,
  MIN_CODING_TOTAL_SCORE,
  type CodeTestCase,
  type CodingContentData,
  type ContentBankDifficulty,
  type ContentBankItemType,
  type ContentBankRubric,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type DescriptionContentData,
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

class CodingTestCaseDto implements CodeTestCase {
  @IsString()
  @MaxLength(10_000)
  stdin!: string;

  @IsString()
  @MaxLength(10_000)
  expectedOutput!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

class CodingContentDataDto implements CodingContentData {
  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  scenario!: string | null;

  @IsArray()
  @ArrayMinSize(CODING_TEST_CASE_COUNT)
  @ArrayMaxSize(CODING_TEST_CASE_COUNT)
  @ValidateNested({ each: true })
  @Type(() => CodingTestCaseDto)
  testCases!: CodingTestCaseDto[];

  @IsInt()
  @Min(MIN_CODING_TOTAL_SCORE)
  @Max(MAX_CODING_TOTAL_SCORE)
  totalScore!: number;
}

/**
 * Payload for `POST /admin/content-bank/items`. `shortAnswer` (Identification | Written) and
 * `rubric` aren't decorator-validated field-by-field — Short Answer's two subtypes' shapes
 * (pair/anyPair term matches, alias maps, reasons, misconceptions) don't map cleanly onto
 * class-validator's nested-DTO model, and the rubric's criteria are open-ended free text.
 * `ContentBankService.createItem` runtime-checks `shortAnswer` by hand before persisting (see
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

  // --- coding ---
  @IsOptional()
  @ValidateNested()
  @Type(() => CodingContentDataDto)
  coding?: CodingContentDataDto;

  // --- diagramming ---
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  modelAnswer?: string;

  @IsOptional()
  @IsObject()
  rubric?: ContentBankRubric;
}
