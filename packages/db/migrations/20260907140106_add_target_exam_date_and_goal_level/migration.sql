-- AlterTable
ALTER TABLE "users" ADD COLUMN     "goal_level" SMALLINT,
ADD COLUMN     "target_exam_date" DATE;

-- CheckConstraint: goal level range (same discipline as practice_items_difficulty_range).
ALTER TABLE "users" ADD CONSTRAINT "users_goal_level_range"
  CHECK (goal_level IS NULL OR goal_level BETWEEN 1 AND 5);
