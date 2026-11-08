-- AlterTable
ALTER TABLE "users" ADD COLUMN     "study_plan_configured_at" TIMESTAMPTZ(3),
ALTER COLUMN "study_days" SET DEFAULT ARRAY[true, true, true, true, true, true, true]::BOOLEAN[];
