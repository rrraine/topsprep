-- AlterTable
ALTER TABLE "users" ADD COLUMN     "custom_target_exam_date" DATE;

-- CheckConstraint
-- Prisma schema has no native way to declare a CHECK constraint, so this is appended by hand
-- after `prisma migrate dev --create-only` generated the column-add above (see schema.prisma
-- comment on User.customTargetExamDate).
ALTER TABLE "users" ADD CONSTRAINT "target_exam_date_xor_custom" CHECK ("target_exam_date" IS NULL OR "custom_target_exam_date" IS NULL);
