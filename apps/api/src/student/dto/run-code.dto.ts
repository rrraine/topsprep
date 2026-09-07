import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../../execution/index.js';

const SUPPORTED_LANGUAGE_SLUGS = Object.keys(SUPPORTED_LANGUAGES);

class RunCodeTestCaseDto {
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

/**
 * Payload for `POST /student/practice/run-code`. This is a demo/stepping-stone endpoint — the
 * real coding-item submission flow will load the item and its (hidden) test cases from the
 * Content Bank rather than accepting them from the client.
 */
export class RunCodeDto {
  @IsIn(SUPPORTED_LANGUAGE_SLUGS)
  language!: string;

  @IsString()
  @MaxLength(100_000)
  sourceCode!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => RunCodeTestCaseDto)
  testCases!: RunCodeTestCaseDto[];
}
