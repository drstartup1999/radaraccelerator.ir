-- CreateEnum
CREATE TYPE "CouncilOutcome" AS ENUM ('accepted', 'conditional', 'rejected');

-- CreateTable
CREATE TABLE "council_evaluations" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "formVersionId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "status" "EvaluationStatus" NOT NULL DEFAULT 'draft',
    "answers" JSONB NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "score" DECIMAL(6,2),
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "council_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_results" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "formVersionId" UUID NOT NULL,
    "memberCount" INTEGER NOT NULL,
    "averages" JSONB NOT NULL,
    "score" DECIMAL(6,2) NOT NULL,
    "acceptScore" DECIMAL(6,2),
    "conditionalScore" DECIMAL(6,2),
    "outcome" "CouncilOutcome",
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "council_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "council_evaluations_memberId_status_idx" ON "council_evaluations"("memberId", "status");

-- CreateIndex
CREATE INDEX "council_evaluations_programId_status_idx" ON "council_evaluations"("programId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "council_evaluations_applicationId_memberId_key" ON "council_evaluations"("applicationId", "memberId");

-- CreateIndex
CREATE UNIQUE INDEX "council_results_applicationId_key" ON "council_results"("applicationId");

-- CreateIndex
CREATE INDEX "council_results_programId_outcome_idx" ON "council_results"("programId", "outcome");

-- AddForeignKey
ALTER TABLE "council_evaluations" ADD CONSTRAINT "council_evaluations_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_results" ADD CONSTRAINT "council_results_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

