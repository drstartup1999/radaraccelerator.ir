-- CreateTable
CREATE TABLE "report_activities" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "formVersionId" UUID NOT NULL,
    "submitter" TEXT NOT NULL DEFAULT 'any',
    "schedule" JSONB NOT NULL,
    "reminders" JSONB NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_reports" (
    "id" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "dueOn" DATE NOT NULL,
    "formVersionId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "answers" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_submissions" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "submittedById" UUID NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verdict" TEXT,
    "feedback" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "report_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "report_activities_programId_archivedAt_idx" ON "report_activities"("programId", "archivedAt");

-- CreateIndex
CREATE INDEX "company_reports_programId_status_idx" ON "company_reports"("programId", "status");

-- CreateIndex
CREATE INDEX "company_reports_enrollmentId_idx" ON "company_reports"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "company_reports_activityId_enrollmentId_dueOn_key" ON "company_reports"("activityId", "enrollmentId", "dueOn");

-- CreateIndex
CREATE UNIQUE INDEX "report_submissions_reportId_number_key" ON "report_submissions"("reportId", "number");

-- AddForeignKey
ALTER TABLE "company_reports" ADD CONSTRAINT "company_reports_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "report_activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_submissions" ADD CONSTRAINT "report_submissions_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "company_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

