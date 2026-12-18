-- CreateTable
CREATE TABLE "company_issues" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolution" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corrective_actions" (
    "id" UUID NOT NULL,
    "issueId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "ownerUserId" UUID,
    "dueOn" DATE,
    "status" TEXT NOT NULL DEFAULT 'open',
    "doneAt" TIMESTAMP(3),
    "doneById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corrective_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "company_issues_enrollmentId_status_idx" ON "company_issues"("enrollmentId", "status");

-- CreateIndex
CREATE INDEX "company_issues_programId_status_idx" ON "company_issues"("programId", "status");

-- CreateIndex
CREATE INDEX "corrective_actions_issueId_idx" ON "corrective_actions"("issueId");

-- AddForeignKey
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "company_issues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

