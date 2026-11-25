import { CONTENT_BANK_ITEM_TYPES, type ContentBankItemType } from '@topsprep/types';
import { SessionMode } from '@topsprep/db';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  Validate,
  ValidateIf,
  ValidateNested,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

const TIME_LIMIT_MINUTES = [0, 5, 10, 20, 30, 60] as const;
/** Time limits only a Simulation Exam (`simulationExamId`) may pick: none, or one of the 1/1.5/2/3
 *  hour options. Every other TARGETED session keeps `TIME_LIMIT_MINUTES`. */
const SIMULATION_TIME_LIMIT_MINUTES = [0, 60, 90, 120, 180] as const;
const CHECK_MODES = ['each', 'end'] as const;

/** `timeLimitMin` must be in the set that matches the config: the simulation set when
 *  `simulationExamId` is present, the ordinary set otherwise. */
@ValidatorConstraint({ name: 'timeLimitMatchesConfig', async: false })
class TimeLimitMatchesConfig implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    const config = args.object as PracticeConfigDto;
    const allowed: readonly unknown[] = config.simulationExamId
      ? SIMULATION_TIME_LIMIT_MINUTES
      : TIME_LIMIT_MINUTES;
    return allowed.includes(value);
  }

  defaultMessage(args: ValidationArguments): string {
    const config = args.object as PracticeConfigDto;
    const allowed = config.simulationExamId ? SIMULATION_TIME_LIMIT_MINUTES : TIME_LIMIT_MINUTES;
    return `timeLimitMin must be one of the following values: ${allowed.join(', ')}`;
  }
}

/** Playground and simulation configs carry no topic picker or type filter. */
const hasTopicPicker = (config: PracticeConfigDto): boolean =>
  !config.practicalOnly && !config.simulationExamId;

/** `PracticeConfig` (@topsprep/types) — TARGETED sessions only, see `StartPracticeSessionDto`. */
export class PracticeConfigDto {
  /** `Area.code`, e.g. `M1` — carried for display only, never used to scope the item pool
   *  (`subtopicIds` already pins it exactly). */
  @ValidateIf(hasTopicPicker)
  @IsString()
  @IsNotEmpty()
  domain!: string;

  /** `Topic.id`s (the Library's "Subtopic" — see `library.interface.ts`). */
  @ValidateIf(hasTopicPicker)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  subtopicIds!: string[];

  /** `[]` means every type. */
  @ValidateIf((config: PracticeConfigDto) => !config.simulationExamId)
  @IsArray()
  @ArrayUnique()
  @IsIn(CONTENT_BANK_ITEM_TYPES, { each: true })
  types!: ContentBankItemType[];

  /** Ignored for a simulation exam: the server forces it to the paper's length. */
  @ValidateIf((config: PracticeConfigDto) => !config.simulationExamId)
  @IsInt()
  @Min(1)
  @Max(500)
  count!: number;

  @Validate(TimeLimitMatchesConfig)
  timeLimitMin!:
    (typeof TIME_LIMIT_MINUTES)[number] | (typeof SIMULATION_TIME_LIMIT_MINUTES)[number];

  @IsIn(CHECK_MODES)
  check!: (typeof CHECK_MODES)[number];

  /** Practical Playground: draws from every published practical item, so `domain` and
   *  `subtopicIds` are not required (the Playground has no topic picker). */
  @IsOptional()
  @IsBoolean()
  practicalOnly?: boolean;

  /** The `SimulationExam` to run — makes this a TOPCIT Simulation Exam attempt (fixed paper, no
   *  topic picker, simulation-only time limits). Never stripped by the global `ValidationPipe`. */
  @IsOptional()
  @IsUUID('all')
  simulationExamId?: string;
}

/** Payload for `POST /student/practice/sessions`. `config` is TARGETED-only — omitted for every
 *  other mode. */
export class StartPracticeSessionDto {
  @IsEnum(SessionMode)
  mode!: SessionMode;

  @IsOptional()
  @ValidateNested()
  @Type(() => PracticeConfigDto)
  config?: PracticeConfigDto;
}
