import { CONTENT_BANK_ITEM_TYPES, type ContentBankItemType } from '@topsprep/types';
import { SessionMode } from '@topsprep/db';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const TIME_LIMIT_MINUTES = [0, 5, 10, 20, 30, 60] as const;
const CHECK_MODES = ['each', 'end'] as const;

/** `PracticeConfig` (@topsprep/types) — TARGETED sessions only, see `StartPracticeSessionDto`. */
export class PracticeConfigDto {
  /** `Area.code`, e.g. `M1` — carried for display only, never used to scope the item pool
   *  (`subtopicIds` already pins it exactly). */
  @IsString()
  @IsNotEmpty()
  domain!: string;

  /** `Topic.id`s (the Library's "Subtopic" — see `library.interface.ts`). */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  subtopicIds!: string[];

  /** `[]` means every type. */
  @IsArray()
  @ArrayUnique()
  @IsIn(CONTENT_BANK_ITEM_TYPES, { each: true })
  types!: ContentBankItemType[];

  @IsInt()
  @Min(1)
  @Max(500)
  count!: number;

  @IsIn(TIME_LIMIT_MINUTES)
  timeLimitMin!: (typeof TIME_LIMIT_MINUTES)[number];

  @IsIn(CHECK_MODES)
  check!: (typeof CHECK_MODES)[number];
}

/** Payload for `POST /student/practice/sessions`. `topicId` is Study Area-only; `config` is
 *  TARGETED-only — both omitted for every other mode. */
export class StartPracticeSessionDto {
  @IsEnum(SessionMode)
  mode!: SessionMode;

  @IsOptional()
  @IsUUID()
  topicId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PracticeConfigDto)
  config?: PracticeConfigDto;
}
