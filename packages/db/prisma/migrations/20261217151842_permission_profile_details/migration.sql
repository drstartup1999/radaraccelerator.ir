-- AlterTable
ALTER TABLE "permission_profiles" ADD COLUMN     "description" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "key" DROP NOT NULL;

