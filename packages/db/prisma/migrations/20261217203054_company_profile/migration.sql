-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "updatedById" UUID;

-- AlterTable
ALTER TABLE "company_members" ADD COLUMN     "addedById" UUID,
ADD COLUMN     "title" TEXT;

