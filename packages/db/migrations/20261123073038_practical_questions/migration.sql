-- CreateEnum
CREATE TYPE "PracticalKind" AS ENUM ('USE_CASE', 'CLASS', 'SEQUENCE', 'ACTIVITY', 'STATE', 'ERD', 'FLOWCHART', 'OTHER_DIAGRAM', 'CODE');

-- AlterTable
ALTER TABLE "model_answers" ADD COLUMN     "model_diagram_xml" TEXT;

-- AlterTable
ALTER TABLE "questions" ADD COLUMN     "practical_kind" "PracticalKind";

-- CreateIndex
CREATE INDEX "questions_practical_kind_idx" ON "questions"("practical_kind");

-- AddCheck: practical_kind is only valid on critical-thinking questions
ALTER TABLE "questions" ADD CONSTRAINT "questions_practical_kind_type_check"
  CHECK ("practical_kind" IS NULL OR "type" = 'CRITICAL_THINKING');
