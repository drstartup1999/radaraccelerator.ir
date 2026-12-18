-- CreateEnum
CREATE TYPE "HeldStageAction" AS ENUM ('advance', 'reject');

-- CreateEnum
CREATE TYPE "DecisionBasis" AS ENUM ('council', 'held_stage');

-- CreateEnum
CREATE TYPE "ConditionStatus" AS ENUM ('pending', 'submitted', 'needs_changes', 'met');

-- CreateTable
CREATE TABLE "held_stage_decisions" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "stage" "AdmissionStageKind" NOT NULL,
    "action" "HeldStageAction" NOT NULL,
    "note" TEXT NOT NULL,
    "decidedById" UUID NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "held_stage_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission_decisions" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "outcome" "CouncilOutcome" NOT NULL,
    "basis" "DecisionBasis" NOT NULL,
    "stage" "AdmissionStageKind",
    "score" DECIMAL(6,2),
    "message" TEXT NOT NULL,
    "announcedById" UUID NOT NULL,
    "announcedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "conditionsMetAt" TIMESTAMP(3),

    CONSTRAINT "admission_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission_conditions" (
    "id" UUID NOT NULL,
    "decisionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "evidence" TEXT,
    "status" "ConditionStatus" NOT NULL DEFAULT 'pending',
    "response" TEXT,
    "fileIds" JSONB NOT NULL DEFAULT '[]',
    "submittedById" UUID,
    "submittedAt" TIMESTAMP(3),
    "feedback" TEXT,
    "reviewNote" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admission_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "held_stage_decisions_applicationId_stage_key" ON "held_stage_decisions"("applicationId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "admission_decisions_applicationId_key" ON "admission_decisions"("applicationId");

-- CreateIndex
CREATE INDEX "admission_decisions_programId_outcome_idx" ON "admission_decisions"("programId", "outcome");

-- CreateIndex
CREATE INDEX "admission_conditions_decisionId_position_idx" ON "admission_conditions"("decisionId", "position");

-- AddForeignKey
ALTER TABLE "held_stage_decisions" ADD CONSTRAINT "held_stage_decisions_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission_decisions" ADD CONSTRAINT "admission_decisions_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission_conditions" ADD CONSTRAINT "admission_conditions_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "admission_decisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

