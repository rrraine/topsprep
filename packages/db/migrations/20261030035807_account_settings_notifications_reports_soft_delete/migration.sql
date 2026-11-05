-- CreateEnum
CREATE TYPE "ReportProblemType" AS ENUM ('BUG', 'WRONG_ANSWER', 'CONTENT_ISSUE', 'ACCOUNT', 'OTHER');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deleted_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "student_notification_preferences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "study_reminders" BOOLEAN NOT NULL DEFAULT true,
    "weekly_progress_report" BOOLEAN NOT NULL DEFAULT true,
    "new_question_sets" BOOLEAN NOT NULL DEFAULT false,
    "reminder_time" TEXT NOT NULL DEFAULT '20:00',
    "reminder_days" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4]::INTEGER[],
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "student_notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reported_problems" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "ReportProblemType" NOT NULL,
    "page" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reported_problems_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_notification_preferences_user_id_key" ON "student_notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "reported_problems_user_id_created_at_idx" ON "reported_problems"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "student_notification_preferences" ADD CONSTRAINT "student_notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reported_problems" ADD CONSTRAINT "reported_problems_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
