-- CreateTable
CREATE TABLE "backup_runs" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "note" TEXT NOT NULL DEFAULT '',
    "actorId" UUID,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "dbBytes" BIGINT NOT NULL DEFAULT 0,
    "dbSha256" TEXT NOT NULL DEFAULT '',
    "fileCount" INTEGER NOT NULL DEFAULT 0,
    "fileBytes" BIGINT NOT NULL DEFAULT 0,
    "tableRows" JSONB,
    "schemaVersion" TEXT NOT NULL DEFAULT '',
    "error" TEXT,

    CONSTRAINT "backup_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restore_runs" (
    "id" UUID NOT NULL,
    "backupId" UUID NOT NULL,
    "safetyBackupId" UUID,
    "status" TEXT NOT NULL DEFAULT 'running',
    "note" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "filesRestored" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "restore_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "hour" INTEGER NOT NULL DEFAULT 3,
    "keep" INTEGER NOT NULL DEFAULT 14,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backup_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backup_runs_status_startedAt_idx" ON "backup_runs"("status", "startedAt");

-- CreateIndex
CREATE INDEX "restore_runs_startedAt_idx" ON "restore_runs"("startedAt");

-- AddForeignKey
ALTER TABLE "restore_runs" ADD CONSTRAINT "restore_runs_backupId_fkey" FOREIGN KEY ("backupId") REFERENCES "backup_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

