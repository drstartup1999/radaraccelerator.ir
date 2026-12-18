-- CreateEnum
CREATE TYPE "EvaluationStatus" AS ENUM ('draft', 'submitted');

-- CreateEnum
CREATE TYPE "InfoRequestStatus" AS ENUM ('open', 'answered', 'closed');

-- CreateTable
CREATE TABLE "evaluations" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "stage" "AdmissionStageKind" NOT NULL,
    "formVersionId" UUID NOT NULL,
    "evaluatorId" UUID NOT NULL,
    "status" "EvaluationStatus" NOT NULL DEFAULT 'draft',
    "answers" JSONB NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "score" DECIMAL(6,2),
    "passScore" DECIMAL(6,2),
    "passed" BOOLEAN,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "info_requests" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "status" "InfoRequestStatus" NOT NULL DEFAULT 'open',
    "requestedById" UUID NOT NULL,
    "replyBody" TEXT,
    "repliedById" UUID,
    "repliedAt" TIMESTAMP(3),
    "closedById" UUID,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "info_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evaluations_programId_status_idx" ON "evaluations"("programId", "status");

-- CreateIndex
CREATE INDEX "evaluations_evaluatorId_status_idx" ON "evaluations"("evaluatorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_applicationId_stage_key" ON "evaluations"("applicationId", "stage");

-- CreateIndex
CREATE INDEX "info_requests_applicationId_createdAt_idx" ON "info_requests"("applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "info_requests_companyId_status_idx" ON "info_requests"("companyId", "status");

-- CreateIndex
CREATE INDEX "info_requests_programId_status_idx" ON "info_requests"("programId", "status");

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "info_requests" ADD CONSTRAINT "info_requests_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

