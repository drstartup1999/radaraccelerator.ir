-- CreateTable
CREATE TABLE "personal_notes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_notes" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "company_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "personal_notes_userId_updatedAt_idx" ON "personal_notes"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "company_notes_companyId_createdAt_idx" ON "company_notes"("companyId", "createdAt");

