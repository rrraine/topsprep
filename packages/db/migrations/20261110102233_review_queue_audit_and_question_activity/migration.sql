-- CreateEnum
CREATE TYPE "QuestionActivityKind" AS ENUM ('ADDED', 'IMPORTED', 'EDITED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'MOVED_TO_DRAFT', 'DELETED');

-- AlterEnum
ALTER TYPE "ReviewStatus" ADD VALUE 'DRAFT';

-- AlterTable
ALTER TABLE "question_drafts" ADD COLUMN     "last_edited_by_id" UUID,
ADD COLUMN     "rejected_at" TIMESTAMPTZ(3),
ADD COLUMN     "rejected_by_id" UUID,
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "submitted_at" TIMESTAMPTZ(3),
ADD COLUMN     "submitted_by_id" UUID;

-- CreateTable
CREATE TABLE "question_activities" (
    "id" UUID NOT NULL,
    "kind" "QuestionActivityKind" NOT NULL,
    "actor_id" UUID NOT NULL,
    "question_id" UUID,
    "question_author_id" UUID,
    "question_excerpt" TEXT,
    "topic_name" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "reason" TEXT,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "question_activities_occurred_at_idx" ON "question_activities"("occurred_at");

-- CreateIndex
CREATE INDEX "question_activities_actor_id_occurred_at_idx" ON "question_activities"("actor_id", "occurred_at");

-- CreateIndex
CREATE INDEX "question_activities_kind_occurred_at_idx" ON "question_activities"("kind", "occurred_at");

-- CreateIndex
CREATE INDEX "question_activities_question_id_idx" ON "question_activities"("question_id");

-- CreateIndex
CREATE INDEX "question_drafts_submitted_by_id_idx" ON "question_drafts"("submitted_by_id");

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_last_edited_by_id_fkey" FOREIGN KEY ("last_edited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_rejected_by_id_fkey" FOREIGN KEY ("rejected_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_activities" ADD CONSTRAINT "question_activities_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_activities" ADD CONSTRAINT "question_activities_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_activities" ADD CONSTRAINT "question_activities_question_author_id_fkey" FOREIGN KEY ("question_author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
