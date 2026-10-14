import { IsUUID } from 'class-validator';

/** Payload for `POST /student/practice/sessions/:id/reveal` — reveal-as-miss. */
export class RevealPracticeItemDto {
  @IsUUID()
  itemId!: string;
}
