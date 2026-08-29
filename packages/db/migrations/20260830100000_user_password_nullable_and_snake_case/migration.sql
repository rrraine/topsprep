-- Convention fix: DB columns must be snake_case (CONVENTIONS.md §2). The init migration
-- shipped "createdAt"/"updatedAt" in camelCase by omission; rename in place rather than
-- drop+add so existing rows keep their values.
ALTER TABLE "users" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "users" RENAME COLUMN "updatedAt" TO "updated_at";

-- A1: Google-only accounts (password_hash OR google_id populated) have no password to hash.
ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL;
