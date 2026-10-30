import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsString, IsUUID, ValidateNested } from 'class-validator';

class DiagnosticResponseDto {
  @IsUUID()
  itemId!: string;

  /** The MCQ option id the student picked. Correctness is resolved server-side against the
   *  Content Bank's real answer key (`StudentService.submitDiagnosticResponses`) — this used to
   *  be a client-supplied `isCorrect` boolean (see docs/TO-RESOLVE.md #38), fixed once
   *  `PracticeItem.contentData` grew a typed MCQ shape with a real answer key to grade against. */
  @IsString()
  optionId!: string;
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
