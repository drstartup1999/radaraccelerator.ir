-- CreateTable
CREATE TABLE "program_phases" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "objectives" JSONB NOT NULL DEFAULT '[]',
    "deliverables" JSONB NOT NULL DEFAULT '[]',
    "milestones" JSONB NOT NULL DEFAULT '[]',
    "startsOn" DATE,
    "endsOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_roadmaps" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "currentPhaseId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_roadmaps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_phases" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "sourcePhaseId" UUID,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "deliverables" JSONB NOT NULL DEFAULT '[]',
    "startsOn" DATE,
    "endsOn" DATE,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmap_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_objectives" (
    "id" UUID NOT NULL,
    "phaseId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "outcome" TEXT NOT NULL DEFAULT '',
    "achievedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmap_objectives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_milestones" (
    "id" UUID NOT NULL,
    "phaseId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "dueOn" DATE,
    "achievedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roadmap_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_changes" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "actorId" UUID,
    "kind" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "reason" TEXT,
    "before" JSONB,
    "after" JSONB,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roadmap_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "program_phases_programId_position_idx" ON "program_phases"("programId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "company_roadmaps_enrollmentId_key" ON "company_roadmaps"("enrollmentId");

-- CreateIndex
CREATE INDEX "company_roadmaps_programId_idx" ON "company_roadmaps"("programId");

-- CreateIndex
CREATE INDEX "company_roadmaps_companyId_idx" ON "company_roadmaps"("companyId");

-- CreateIndex
CREATE INDEX "roadmap_phases_roadmapId_position_idx" ON "roadmap_phases"("roadmapId", "position");

-- CreateIndex
CREATE INDEX "roadmap_objectives_phaseId_position_idx" ON "roadmap_objectives"("phaseId", "position");

-- CreateIndex
CREATE INDEX "roadmap_milestones_phaseId_position_idx" ON "roadmap_milestones"("phaseId", "position");

-- CreateIndex
CREATE INDEX "roadmap_changes_roadmapId_at_idx" ON "roadmap_changes"("roadmapId", "at");

-- AddForeignKey
ALTER TABLE "roadmap_phases" ADD CONSTRAINT "roadmap_phases_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "company_roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_objectives" ADD CONSTRAINT "roadmap_objectives_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "roadmap_phases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_milestones" ADD CONSTRAINT "roadmap_milestones_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "roadmap_phases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_changes" ADD CONSTRAINT "roadmap_changes_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "company_roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

