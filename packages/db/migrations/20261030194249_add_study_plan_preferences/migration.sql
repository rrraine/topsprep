-- AlterTable
ALTER TABLE "users" ADD COLUMN     "session_length_minutes" INTEGER NOT NULL DEFAULT 25,
ADD COLUMN     "study_days" BOOLEAN[] DEFAULT ARRAY[true, true, true, true, true, true, false]::BOOLEAN[];
