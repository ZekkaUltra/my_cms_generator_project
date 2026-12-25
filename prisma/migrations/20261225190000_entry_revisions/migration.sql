-- AlterTable
ALTER TABLE "entries" ADD COLUMN     "published_revision_id" UUID;

-- CreateTable
CREATE TABLE "entry_revisions" (
    "id" UUID NOT NULL,
    "entry_id" UUID NOT NULL,
    "data" JSONB NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entry_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "entry_revisions_entry_id_created_at_idx" ON "entry_revisions"("entry_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "entries_published_revision_id_key" ON "entries"("published_revision_id");

-- AddForeignKey
ALTER TABLE "entries" ADD CONSTRAINT "entries_published_revision_id_fkey" FOREIGN KEY ("published_revision_id") REFERENCES "entry_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_revisions" ADD CONSTRAINT "entry_revisions_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_revisions" ADD CONSTRAINT "entry_revisions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Entries that are already published keep showing what they show today:
-- their current data becomes their first published version.
INSERT INTO "entry_revisions" ("id", "entry_id", "data", "created_by", "created_at")
SELECT gen_random_uuid(), "id", "data", "created_by", COALESCE("published_at", "updated_at")
FROM "entries"
WHERE "status" = 'published';

UPDATE "entries" AS e
SET "published_revision_id" = r."id"
FROM "entry_revisions" AS r
WHERE r."entry_id" = e."id" AND e."status" = 'published';
