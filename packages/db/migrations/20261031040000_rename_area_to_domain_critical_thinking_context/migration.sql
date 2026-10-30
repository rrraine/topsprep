-- Hand-written rename migration — `prisma migrate dev`'s diff engine can't tell a rename from a
-- drop+recreate, and would have dropped the 4-row `areas` table and the 24 non-null `area_id`
-- values on `sections` (see schema.prisma's Domain doc comment for why this is a rename, not a
-- new concept). Renames only; no data is dropped or recreated.

-- Area -> Domain (the M1-M4 syllabus division). Renamed to match Pebble_Question_Bank.xlsx's own
-- `domain` table naming.
ALTER TABLE "areas" RENAME TO "domains";
ALTER TABLE "domains" RENAME CONSTRAINT "areas_pkey" TO "domains_pkey";
ALTER TABLE "domains" RENAME CONSTRAINT "areas_code_key" TO "domains_code_key";
ALTER TABLE "domains" RENAME CONSTRAINT "areas_domain_id_fkey" TO "domains_competency_domain_id_fkey";

-- Domain.domainId -> competencyDomainId: avoids colliding with this table's own new name — still
-- the same FK to `competency_domains` (Technology / Business-Strategy), untouched otherwise.
ALTER TABLE "domains" RENAME COLUMN "domain_id" TO "competency_domain_id";

-- Section.areaId -> domainId: now points at `domains` (renamed from `areas`).
ALTER TABLE "sections" RENAME COLUMN "area_id" TO "domain_id";
ALTER TABLE "sections" RENAME CONSTRAINT "sections_area_id_fkey" TO "sections_domain_id_fkey";

-- ItemType: MCQ -> MULTIPLE_CHOICE, DESCRIPTION -> DESCRIPTIVE (matches the question bank's own
-- type names), plus the new CRITICAL_THINKING type. `practice_items`/`item_drafts` are empty of
-- MCQ/DESCRIPTION rows at migration time (content bank was cleared), so the rename is safe.
ALTER TYPE "ItemType" RENAME VALUE 'MCQ' TO 'MULTIPLE_CHOICE';
ALTER TYPE "ItemType" RENAME VALUE 'DESCRIPTION' TO 'DESCRIPTIVE';
ALTER TYPE "ItemType" ADD VALUE 'CRITICAL_THINKING';

-- Shared context block (markdown or image) — replaces the old per-type `scenario` field that
-- lived inside `content_data`; any item type can carry one now, not just Description/Performance.
ALTER TABLE "practice_items" ADD COLUMN "context" JSONB;
ALTER TABLE "item_drafts" ADD COLUMN "context" JSONB;
