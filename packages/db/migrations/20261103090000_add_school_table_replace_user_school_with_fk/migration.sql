-- CreateTable
CREATE TABLE "schools" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "schools_name_key" ON "schools"("name");

-- CreateIndex
CREATE UNIQUE INDEX "schools_normalized_name_key" ON "schools"("normalized_name");

-- CreateIndex
CREATE INDEX "schools_status_idx" ON "schools"("status");

-- AlterTable: add the new FK column first; `school` (old free-text) is dropped only after it's
-- been backfilled below.
ALTER TABLE "users" ADD COLUMN "school_id" UUID;

-- DataMigration: backfill `schools` from the distinct existing `users.school` values, deduped by
-- the same normalized form `normalizeSchoolName` (@topsprep/types) computes app-side (trim, inner
-- whitespace collapsed, lower-cased). Inserted as APPROVED since these are already in production
-- use, not new onboarding submissions pending review. `gen_random_uuid()` (built into Postgres 13+
-- core) stands in for Prisma's client-side `uuid(7)` default here, since this INSERT runs in raw
-- SQL, not through Prisma Client.
INSERT INTO "schools" ("id", "name", "normalized_name", "status", "updated_at")
SELECT
    gen_random_uuid(),
    (array_agg(DISTINCT trim(school) ORDER BY trim(school)))[1],
    lower(trim(regexp_replace(school, '\s+', ' ', 'g'))),
    'APPROVED',
    CURRENT_TIMESTAMP
FROM "users"
WHERE school IS NOT NULL AND trim(school) <> ''
GROUP BY lower(trim(regexp_replace(school, '\s+', ' ', 'g')));

-- Point each existing user at its backfilled school row.
UPDATE "users"
SET "school_id" = "schools"."id"
FROM "schools"
WHERE "users".school IS NOT NULL
  AND trim("users".school) <> ''
  AND lower(trim(regexp_replace("users".school, '\s+', ' ', 'g'))) = "schools"."normalized_name";

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable: drop the old free-text column now that every non-null value has a matching
-- `school_id`.
ALTER TABLE "users" DROP COLUMN "school";
