import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsString, IsUUID, ValidateNested } from 'class-validator';

class DiagnosticResponseDto {
  @IsUUID()
  itemId!: string;

  /** The option id the student picked. `StudentService.submitDiagnosticResponses` grades this
   *  against the real stored answer via `ContentBankService.gradeMcqResponses` — never trust a
   *  client-reported correctness value (closes `docs/TO-RESOLVE.md` #38). */
  @IsString()
  selectedOptionId!: string;
}

/** Payload for `POST /student/practice/sessions/:id/diagnostic-responses`. One entry per item the
 * student answered during the Diagnostic Placement Assessment — order in the array is treated as
 * the order the items were answered in (drives the BKT fold in `recordDiagnosticResponses`). */
export class SubmitDiagnosticResponsesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DiagnosticResponseDto)
  responses!: DiagnosticResponseDto[];
}
