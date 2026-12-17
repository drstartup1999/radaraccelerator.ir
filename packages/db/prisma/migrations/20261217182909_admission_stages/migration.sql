-- CreateEnum
CREATE TYPE "AdmissionStageKind" AS ENUM ('application', 'cv_review', 'initial_interview', 'language', 'business_knowledge', 'psychological', 'council');

-- CreateEnum
CREATE TYPE "StageEvaluatorRole" AS ENUM ('coach', 'mentor', 'evaluator', 'council');

-- CreateTable
CREATE TABLE "admission_stages" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "kind" "AdmissionStageKind" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "formVersionId" UUID,
    "evaluatorRole" "StageEvaluatorRole",
    "passScore" DECIMAL(6,2),
    "acceptScore" DECIMAL(6,2),
    "conditionalScore" DECIMAL(6,2),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admission_stages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admission_stages_programId_kind_key" ON "admission_stages"("programId", "kind");

