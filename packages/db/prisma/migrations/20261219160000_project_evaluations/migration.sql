-- CreateTable
CREATE TABLE "project_evaluation_settings" (
    "programId" UUID NOT NULL,
    "formVersionId" UUID,
    "updatedById" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_evaluation_settings_pkey" PRIMARY KEY ("programId")
);

-- CreateTable
CREATE TABLE "project_evaluations" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "milestoneId" UUID,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "formVersionId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "cancelReason" TEXT,
    "closedById" UUID,
    "closeNote" TEXT,
    "memberCount" INTEGER,
    "averages" JSONB,
    "score" DECIMAL(6,2),
    "computedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_reviews" (
    "id" UUID NOT NULL,
    "evaluationId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "answers" JSONB NOT NULL DEFAULT '{}',
    "comment" TEXT NOT NULL DEFAULT '',
    "score" DECIMAL(6,2),
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_evaluations_programId_status_idx" ON "project_evaluations"("programId", "status");

-- CreateIndex
CREATE INDEX "project_evaluations_enrollmentId_idx" ON "project_evaluations"("enrollmentId");

-- CreateIndex
CREATE INDEX "project_evaluations_milestoneId_idx" ON "project_evaluations"("milestoneId");

-- CreateIndex
CREATE INDEX "project_reviews_memberId_status_idx" ON "project_reviews"("memberId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "project_reviews_evaluationId_memberId_key" ON "project_reviews"("evaluationId", "memberId");

-- AddForeignKey
ALTER TABLE "project_reviews" ADD CONSTRAINT "project_reviews_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "project_evaluations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

