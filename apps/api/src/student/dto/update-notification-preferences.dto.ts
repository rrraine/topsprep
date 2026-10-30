import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** Payload for `PUT /student/notifications/preferences`. The Settings form always submits every
 *  field — no partial-update case, unlike `UpdateExamGoalDto`. */
export class UpdateNotificationPreferencesDto {
  @IsBoolean()
  studyReminders!: boolean;

  @IsBoolean()
  weeklyProgressReport!: boolean;

  @IsBoolean()
  newQuestionSets!: boolean;

  /** 24h "HH:mm". */
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  reminderTime!: string;

  /** 0 (Mon) – 6 (Sun). */
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  reminderDays!: number[];
}
