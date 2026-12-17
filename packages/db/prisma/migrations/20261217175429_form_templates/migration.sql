-- CreateEnum
CREATE TYPE "FormPurpose" AS ENUM ('application', 'cv_review', 'interview', 'language', 'business_knowledge', 'council', 'company_report', 'staff_evaluation', 'project_evaluation', 'course_assessment', 'other');

-- CreateEnum
CREATE TYPE "FormTemplateStatus" AS ENUM ('active', 'archived');

-- CreateTable
CREATE TABLE "form_templates" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "purpose" "FormPurpose" NOT NULL,
    "description" TEXT,
    "status" "FormTemplateStatus" NOT NULL DEFAULT 'active',
    "draft" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_versions" (
    "id" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "note" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" UUID,

    CONSTRAINT "form_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "form_templates_status_purpose_idx" ON "form_templates"("status", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "form_versions_templateId_number_key" ON "form_versions"("templateId", "number");

-- AddForeignKey
ALTER TABLE "form_versions" ADD CONSTRAINT "form_versions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "form_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

