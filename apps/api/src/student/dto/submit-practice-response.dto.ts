import { IsObject, IsUUID } from 'class-validator';

/**
 * Payload for `POST /student/practice/sessions/:id/responses`. `answer` is a `PracticeItemAnswer`
 * (@topsprep/types) — a union keyed by the item's type/subtype, which class-validator's nested-DTO
 * model can't express. It's validated against the actual item by `parsePracticeItemAnswer`
 * (content-bank/) before grading, so a malformed or mismatched answer is a 400, never a grading
 * error. Correctness is never client-supplied on this route — the server grades it.
 */
export class SubmitPracticeResponseDto {
  @IsUUID()
  itemId!: string;

  @IsObject()
  answer!: Record<string, unknown>;
}
