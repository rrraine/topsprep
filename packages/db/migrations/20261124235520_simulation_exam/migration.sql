-- CreateTable
CREATE TABLE "simulation_exams" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "simulation_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulation_exam_items" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,

    CONSTRAINT "simulation_exam_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "simulation_exam_items_question_id_key" ON "simulation_exam_items"("question_id");

-- CreateIndex
CREATE INDEX "simulation_exam_items_exam_id_idx" ON "simulation_exam_items"("exam_id");

-- CreateIndex
CREATE UNIQUE INDEX "simulation_exam_items_exam_id_position_key" ON "simulation_exam_items"("exam_id", "position");

-- AddForeignKey
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "simulation_exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddCheck: paper positions are 1-based
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_position_check"
  CHECK ("position" > 0);

-- AddCheck: every paper item is worth something
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_points_check"
  CHECK ("points" > 0);
