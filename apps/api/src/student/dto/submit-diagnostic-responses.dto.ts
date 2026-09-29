import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsUUID, ValidateNested } from 'class-validator';

class DiagnosticResponseDto {
  @IsUUID()
  itemId!: string;

  /**
   * Client-supplied for now — this is a demo/stepping-stone endpoint, same caveat as
   * `RunCodeDto`/`ExplainItemDto`: `PracticeItem.payload` has no typed schema yet for the server
   * to grade an MCQ answer against, so correctness is reported by the client rather than resolved
   * from the Content Bank. See `docs/TO-RESOLVE.md`.
   */
  @IsBoolean()
  isCorrect!: boolean;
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
