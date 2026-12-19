-- CreateTable
CREATE TABLE "crm_records" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "ownerId" UUID,
    "summary" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "website" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "nextFollowUp" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_contacts" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_entries" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "fileId" UUID,
    "data" JSONB,
    "actorId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "crm_records_status_idx" ON "crm_records"("status");

-- CreateIndex
CREATE INDEX "crm_records_ownerId_idx" ON "crm_records"("ownerId");

-- CreateIndex
CREATE INDEX "crm_records_nextFollowUp_idx" ON "crm_records"("nextFollowUp");

-- CreateIndex
CREATE INDEX "crm_contacts_recordId_idx" ON "crm_contacts"("recordId");

-- CreateIndex
CREATE INDEX "crm_entries_recordId_occurredAt_idx" ON "crm_entries"("recordId", "occurredAt");

-- AddForeignKey
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "crm_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_entries" ADD CONSTRAINT "crm_entries_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "crm_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- CRM history is append-only (P-65): entries are never edited or deleted.
CREATE OR REPLACE FUNCTION crm_entries_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'crm_entries is append-only' USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER crm_entries_no_update_delete
  BEFORE UPDATE OR DELETE ON "crm_entries"
  FOR EACH ROW EXECUTE FUNCTION crm_entries_append_only();
