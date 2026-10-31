-- Drop practice_sessions CHECK constraints that reference "mode"/"status" before those columns'
-- enum types are swapped below (a CHECK's compiled cast pins the enum OID at creation time, so it
-- can't survive a RENAME-swap of the underlying type). Recreated after the swap.
ALTER TABLE "practice_sessions" DROP CONSTRAINT "practice_sessions_completed_at_requires_final_status";
ALTER TABLE "practice_sessions" DROP CONSTRAINT "practice_sessions_mock_exam_fields_scoped";
ALTER TABLE "practice_sessions" DROP CONSTRAINT "practice_sessions_config_scoped";
ALTER TABLE "practice_sessions" DROP CONSTRAINT "practice_sessions_topic_id_scoped";

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('MULTIPLE_CHOICE', 'SHORT_ANSWER', 'DESCRIPTIVE', 'CRITICAL_THINKING');

-- CreateEnum
CREATE TYPE "ContextType" AS ENUM ('TEXTCODE', 'IMAGE');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'ADMIN_REVIEWER';

-- AlterEnum
BEGIN;
CREATE TYPE "SessionMode_new" AS ENUM ('TARGETED', 'ZEN', 'MOCK_EXAM');
ALTER TABLE "practice_sessions" ALTER COLUMN "mode" TYPE "SessionMode_new" USING ("mode"::text::"SessionMode_new");
ALTER TYPE "SessionMode" RENAME TO "SessionMode_old";
ALTER TYPE "SessionMode_new" RENAME TO "SessionMode";
DROP TYPE "public"."SessionMode_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "SessionStatus_new" AS ENUM ('IN_PROGRESS', 'SUBMITTED');
ALTER TABLE "public"."practice_sessions" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "practice_sessions" ALTER COLUMN "status" TYPE "SessionStatus_new" USING ("status"::text::"SessionStatus_new");
ALTER TYPE "SessionStatus" RENAME TO "SessionStatus_old";
ALTER TYPE "SessionStatus_new" RENAME TO "SessionStatus";
DROP TYPE "public"."SessionStatus_old";
ALTER TABLE "practice_sessions" ALTER COLUMN "status" SET DEFAULT 'IN_PROGRESS';
COMMIT;

-- DropForeignKey
ALTER TABLE "item_drafts" DROP CONSTRAINT "item_drafts_reviewer_id_fkey";

-- DropForeignKey
ALTER TABLE "item_drafts" DROP CONSTRAINT "item_drafts_submitted_by_id_fkey";

-- DropForeignKey
ALTER TABLE "item_drafts" DROP CONSTRAINT "item_drafts_subtopic_id_fkey";

-- DropForeignKey
ALTER TABLE "item_drafts" DROP CONSTRAINT "item_drafts_topic_id_fkey";

-- DropForeignKey
ALTER TABLE "item_explanations" DROP CONSTRAINT "item_explanations_item_id_fkey";

-- DropForeignKey
ALTER TABLE "item_responses" DROP CONSTRAINT "item_responses_item_id_fkey";

-- DropForeignKey
ALTER TABLE "item_responses" DROP CONSTRAINT "item_responses_session_id_fkey";

-- DropForeignKey
ALTER TABLE "item_responses" DROP CONSTRAINT "item_responses_user_id_fkey";

-- DropForeignKey
ALTER TABLE "mock_exam_items" DROP CONSTRAINT "mock_exam_items_item_id_fkey";

-- DropForeignKey
ALTER TABLE "practice_items" DROP CONSTRAINT "practice_items_author_id_fkey";

-- DropForeignKey
ALTER TABLE "practice_items" DROP CONSTRAINT "practice_items_draft_id_fkey";

-- DropForeignKey
ALTER TABLE "practice_items" DROP CONSTRAINT "practice_items_subtopic_id_fkey";

-- DropForeignKey
ALTER TABLE "practice_items" DROP CONSTRAINT "practice_items_topic_id_fkey";

-- DropForeignKey
ALTER TABLE "practice_sessions" DROP CONSTRAINT "practice_sessions_topic_id_fkey";

-- DropForeignKey
ALTER TABLE "subtopics" DROP CONSTRAINT "subtopics_topic_id_fkey";

-- DropIndex
DROP INDEX "domains_code_key";

-- DropIndex
DROP INDEX "mock_exam_items_session_id_item_id_key";

-- DropIndex
DROP INDEX "sections_code_key";

-- DropIndex
DROP INDEX "subsections_code_key";

-- DropIndex
DROP INDEX "topics_code_key";

-- AlterTable
ALTER TABLE "domains" DROP COLUMN "code";

-- AlterTable
ALTER TABLE "mock_exam_items" DROP COLUMN "item_id",
ADD COLUMN     "question_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "practice_sessions" DROP COLUMN "time_limit_seconds",
DROP COLUMN "topic_id";

-- AlterTable
ALTER TABLE "sections" DROP COLUMN "code",
DROP COLUMN "display_order",
ADD COLUMN     "description" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "subsections" DROP COLUMN "code",
DROP COLUMN "display_order",
ADD COLUMN     "description" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "topics" DROP COLUMN "code",
DROP COLUMN "display_order",
DROP COLUMN "reference_url";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "deleted_at",
DROP COLUMN "goal_level",
DROP COLUMN "password",
ADD COLUMN     "country" VARCHAR(50),
ADD COLUMN     "goal_competency_level" INTEGER,
ADD COLUMN     "is_soft_deleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "password_hash" TEXT,
ADD COLUMN     "school" VARCHAR(100),
ADD COLUMN     "soft_deleted_at" TIMESTAMPTZ(3),
ALTER COLUMN "first_name" SET NOT NULL,
ALTER COLUMN "last_name" SET NOT NULL;

-- DropTable
DROP TABLE "item_drafts";

-- DropTable
DROP TABLE "item_explanations";

-- DropTable
DROP TABLE "item_responses";

-- DropTable
DROP TABLE "practice_items";

-- DropTable
DROP TABLE "subtopics";

-- DropEnum
DROP TYPE "ItemOrigin";

-- DropEnum
DROP TYPE "ItemType";

-- CreateTable
CREATE TABLE "user_session_counter" (
    "user_id" UUID NOT NULL,
    "zen_count" SMALLINT NOT NULL DEFAULT 0,
    "mock_exam_count" SMALLINT NOT NULL DEFAULT 0,

    CONSTRAINT "user_session_counter_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "registration_dates" (
    "date" DATE NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT false,
    "is_over" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "registration_dates_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "competency_levels" (
    "competency_code" INTEGER NOT NULL,
    "competency_name" VARCHAR(100) NOT NULL,
    "min_score" SMALLINT NOT NULL,
    "max_score" SMALLINT NOT NULL,

    CONSTRAINT "competency_levels_pkey" PRIMARY KEY ("competency_code"),
    CONSTRAINT "competency_levels_min_max_check" CHECK ("min_score" <= "max_score")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "domain_id" INTEGER NOT NULL,
    "topic_id" UUID NOT NULL,
    "type" "QuestionType" NOT NULL,
    "question_text" TEXT NOT NULL,
    "ai_explanation_text" TEXT NOT NULL,
    "critical_thinking_score" SMALLINT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "questions_critical_thinking_score_check" CHECK (
        ("type" = 'CRITICAL_THINKING' AND "critical_thinking_score" IN (40, 60, 80, 100))
        OR
        ("type" <> 'CRITICAL_THINKING' AND "critical_thinking_score" IS NULL)
    )
);

-- CreateTable
CREATE TABLE "mcq_options" (
    "id" UUID NOT NULL,
    "options" JSONB NOT NULL,
    "correct_ans" CHAR(1) NOT NULL,

    CONSTRAINT "mcq_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "model_answers" (
    "id" UUID NOT NULL,
    "model_text" JSONB NOT NULL,

    CONSTRAINT "model_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "context_blocks" (
    "id" UUID NOT NULL,
    "context_type" "ContextType" NOT NULL,
    "context_textcode" TEXT,

    CONSTRAINT "context_blocks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "context_blocks_textcode_scoped" CHECK (
        ("context_type" = 'TEXTCODE' AND "context_textcode" IS NOT NULL)
        OR
        ("context_type" = 'IMAGE' AND "context_textcode" IS NULL)
    )
);

-- CreateTable
CREATE TABLE "context_block_images" (
    "id" UUID NOT NULL,
    "image_path" TEXT NOT NULL,
    "alt_text" TEXT NOT NULL,

    CONSTRAINT "context_block_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_drafts" (
    "id" UUID NOT NULL,
    "domain_id" INTEGER NOT NULL,
    "topic_id" UUID NOT NULL,
    "type" "QuestionType" NOT NULL,
    "question_text" TEXT NOT NULL,
    "ai_explanation_text" TEXT NOT NULL,
    "critical_thinking_score" SMALLINT,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "question_drafts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "question_drafts_critical_thinking_score_check" CHECK (
        ("type" = 'CRITICAL_THINKING' AND "critical_thinking_score" IN (40, 60, 80, 100))
        OR
        ("type" <> 'CRITICAL_THINKING' AND "critical_thinking_score" IS NULL)
    )
);

-- CreateTable
CREATE TABLE "question_responses" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "is_correct" BOOLEAN,
    "response_payload" JSONB,
    "points_awarded" DECIMAL(6,2),
    "max_points" SMALLINT,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_responses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "item_responses_points_awarded_check" CHECK (
        "points_awarded" IS NULL OR "max_points" IS NULL OR "points_awarded" BETWEEN 0 AND "max_points"
    )
);

-- CreateIndex
CREATE INDEX "questions_domain_id_idx" ON "questions"("domain_id");

-- CreateIndex
CREATE INDEX "questions_topic_id_idx" ON "questions"("topic_id");

-- CreateIndex
CREATE INDEX "questions_type_idx" ON "questions"("type");

-- CreateIndex
CREATE INDEX "question_drafts_status_idx" ON "question_drafts"("status");

-- CreateIndex
CREATE INDEX "question_responses_user_id_question_id_idx" ON "question_responses"("user_id", "question_id");

-- CreateIndex
CREATE INDEX "question_responses_session_id_idx" ON "question_responses"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_exam_items_session_id_question_id_key" ON "mock_exam_items"("session_id", "question_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_target_exam_date_fkey" FOREIGN KEY ("target_exam_date") REFERENCES "registration_dates"("date") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_goal_competency_level_fkey" FOREIGN KEY ("goal_competency_level") REFERENCES "competency_levels"("competency_code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_session_counter" ADD CONSTRAINT "user_session_counter_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mcq_options" ADD CONSTRAINT "mcq_options_id_fkey" FOREIGN KEY ("id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "model_answers" ADD CONSTRAINT "model_answers_id_fkey" FOREIGN KEY ("id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_blocks" ADD CONSTRAINT "context_blocks_id_fkey" FOREIGN KEY ("id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_block_images" ADD CONSTRAINT "context_block_images_id_fkey" FOREIGN KEY ("id") REFERENCES "context_blocks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_responses" ADD CONSTRAINT "question_responses_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_responses" ADD CONSTRAINT "question_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_responses" ADD CONSTRAINT "question_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Recreate practice_sessions CHECK constraints dropped above, updated for the removed
-- topic_id/time_limit_seconds columns and SessionMode's narrowed value set.
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_completed_at_requires_final_status"
    CHECK ("completed_at" IS NULL OR "status" <> 'IN_PROGRESS');

ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_mock_exam_fields_scoped"
    CHECK ("mode" = 'MOCK_EXAM' OR "score_percent" IS NULL);

ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_config_scoped"
    CHECK (("mode" = 'TARGETED') = ("config" IS NOT NULL));

-- Postgres trigger to maintain questions.updated_at (Question.updatedAt has no @updatedAt in
-- schema.prisma — this trigger is the source of truth for that column, not Prisma).
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
BEFORE UPDATE ON "questions"
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

-- Seed the fixed 5-tier TOPCIT competency scale — reference data that never changes, so it's
-- part of the migration rather than seed.ts (same discipline as the hand-added CHECKs above).
INSERT INTO "competency_levels" ("competency_code", "competency_name", "min_score", "max_score")
VALUES
    (1, 'Novice', 1, 149),
    (2, 'Advanced Beginner', 150, 399),
    (3, 'Competent', 400, 649),
    (4, 'Proficient', 650, 849),
    (5, 'Expert', 850, 1000)
ON CONFLICT ("competency_code") DO NOTHING;
