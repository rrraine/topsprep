import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query params for `GET /student/library/topics/:topicId/questions` — mirrors the Admin Content
 *  Bank's `page`/`pageSize` pagination (`ListContentBankItemsDto`), minus the filters it has no
 *  use for here. */
export class ListLibraryTopicQuestionsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize = 10;
}
