-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('draft', 'submitted');

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "enrollmentId" UUID,
    "formVersionId" UUID NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'draft',
    "answers" JSONB NOT NULL,
    "profileSnapshot" JSONB,
    "createdById" UUID NOT NULL,
    "updatedById" UUID,
    "submittedById" UUID,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "applications_programId_status_idx" ON "applications"("programId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "applications_companyId_programId_key" ON "applications"("companyId", "programId");

