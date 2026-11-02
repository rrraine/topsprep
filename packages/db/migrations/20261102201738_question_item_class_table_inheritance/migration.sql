-- DropForeignKey
ALTER TABLE "question_drafts" DROP CONSTRAINT "question_drafts_domain_id_fkey";

-- DropForeignKey
ALTER TABLE "question_drafts" DROP CONSTRAINT "question_drafts_topic_id_fkey";

-- AlterTable
ALTER TABLE "domains" ADD COLUMN     "code" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "mock_exam_reports" DROP COLUMN "model",
DROP COLUMN "narrative";

-- AlterTable
ALTER TABLE "question_drafts" DROP COLUMN "ai_explanation_text",
DROP COLUMN "created_at",
DROP COLUMN "critical_thinking_score",
DROP COLUMN "domain_id",
DROP COLUMN "question_text",
DROP COLUMN "topic_id",
DROP COLUMN "type",
DROP COLUMN "updated_at";

-- AlterTable
ALTER TABLE "reported_problems" ADD COLUMN     "is_resolved" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "sections" ADD COLUMN     "code" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "subsections" ADD COLUMN     "code" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "code" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "question_items" (
    "id" UUID NOT NULL,

    CONSTRAINT "question_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "domains_code_key" ON "domains"("code");

-- CreateIndex
CREATE UNIQUE INDEX "sections_code_key" ON "sections"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subsections_code_key" ON "subsections"("code");

-- CreateIndex
CREATE UNIQUE INDEX "topics_code_key" ON "topics"("code");

-- AddForeignKey
ALTER TABLE "question_items" ADD CONSTRAINT "question_items_id_fkey" FOREIGN KEY ("id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_drafts" ADD CONSTRAINT "question_drafts_id_fkey" FOREIGN KEY ("id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
