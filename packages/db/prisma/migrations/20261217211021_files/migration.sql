-- CreateEnum
CREATE TYPE "FileScanStatus" AS ENUM ('skipped', 'pending', 'clean', 'infected');

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "ownerType" TEXT NOT NULL,
    "ownerId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "scanStatus" "FileScanStatus" NOT NULL DEFAULT 'skipped',
    "uploadedById" UUID NOT NULL,
    "linkedType" TEXT,
    "linkedId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "files_storageKey_key" ON "files"("storageKey");

-- CreateIndex
CREATE INDEX "files_ownerType_ownerId_idx" ON "files"("ownerType", "ownerId");

-- CreateIndex
CREATE INDEX "files_linkedType_linkedId_idx" ON "files"("linkedType", "linkedId");

