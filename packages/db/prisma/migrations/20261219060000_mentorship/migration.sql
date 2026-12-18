-- CreateTable
CREATE TABLE "mentor_profiles" (
    "userId" UUID NOT NULL,
    "headline" TEXT NOT NULL,
    "bio" TEXT NOT NULL DEFAULT '',
    "expertise" TEXT[],
    "background" TEXT NOT NULL DEFAULT '',
    "experienceYears" INTEGER,
    "languages" TEXT[],
    "available" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mentor_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "mentorship_requests" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "mentorId" UUID,
    "topic" TEXT NOT NULL,
    "need" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "requestedById" UUID NOT NULL,
    "recommendedById" UUID,
    "recommendNote" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedById" UUID,
    "decidedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mentorship_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentorship_reports" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "issues" TEXT NOT NULL,
    "recommendations" TEXT NOT NULL,
    "opportunities" TEXT NOT NULL DEFAULT '',
    "risks" TEXT NOT NULL DEFAULT '',
    "nextSteps" TEXT NOT NULL,
    "followUp" TEXT NOT NULL DEFAULT '',
    "followUpDone" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mentorship_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mentorship_requests_companyId_createdAt_idx" ON "mentorship_requests"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "mentorship_requests_mentorId_status_idx" ON "mentorship_requests"("mentorId", "status");

-- CreateIndex
CREATE INDEX "mentorship_requests_programId_status_idx" ON "mentorship_requests"("programId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "mentorship_reports_eventId_key" ON "mentorship_reports"("eventId");

-- CreateIndex
CREATE INDEX "mentorship_reports_requestId_idx" ON "mentorship_reports"("requestId");

-- AddForeignKey
ALTER TABLE "mentorship_reports" ADD CONSTRAINT "mentorship_reports_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "mentorship_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

