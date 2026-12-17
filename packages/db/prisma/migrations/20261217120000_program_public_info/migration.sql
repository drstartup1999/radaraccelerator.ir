-- AlterTable
ALTER TABLE "programs" ADD COLUMN     "publicInfo" JSONB,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "summary" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "programs_slug_key" ON "programs"("slug");

