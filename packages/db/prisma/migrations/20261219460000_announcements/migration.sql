-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "programId" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_recipients" (
    "announcementId" UUID NOT NULL,
    "companyId" UUID NOT NULL,

    CONSTRAINT "announcement_recipients_pkey" PRIMARY KEY ("announcementId","companyId")
);

-- CreateIndex
CREATE INDEX "announcements_createdAt_idx" ON "announcements"("createdAt");

-- CreateIndex
CREATE INDEX "announcement_recipients_companyId_idx" ON "announcement_recipients"("companyId");

-- AddForeignKey
ALTER TABLE "announcement_recipients" ADD CONSTRAINT "announcement_recipients_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Announcements are sent once and kept as sent (P-71).
CREATE FUNCTION announcements_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'announcements are append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER announcements_no_update BEFORE UPDATE OR DELETE ON "announcements" FOR EACH ROW EXECUTE FUNCTION announcements_immutable();
CREATE TRIGGER announcement_recipients_no_update BEFORE UPDATE OR DELETE ON "announcement_recipients" FOR EACH ROW EXECUTE FUNCTION announcements_immutable();
