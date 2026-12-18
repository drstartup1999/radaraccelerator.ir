-- CreateTable
CREATE TABLE "meeting_records" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "decisions" TEXT NOT NULL DEFAULT '',
    "internalNotes" TEXT NOT NULL DEFAULT '',
    "sharedAt" TIMESTAMP(3),
    "authorId" UUID NOT NULL,
    "updatedById" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_actions" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "ownerUserId" UUID,
    "dueOn" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "doneById" UUID,
    "doneAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "meeting_records_eventId_key" ON "meeting_records"("eventId");

-- CreateIndex
CREATE INDEX "meeting_actions_recordId_idx" ON "meeting_actions"("recordId");

-- CreateIndex
CREATE INDEX "meeting_actions_status_dueOn_idx" ON "meeting_actions"("status", "dueOn");

-- AddForeignKey
ALTER TABLE "meeting_records" ADD CONSTRAINT "meeting_records_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "calendar_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_actions" ADD CONSTRAINT "meeting_actions_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "meeting_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

