-- CreateTable
CREATE TABLE "graduation_records" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "internalNote" TEXT NOT NULL DEFAULT '',
    "actorId" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "graduation_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "graduation_records_enrollmentId_key" ON "graduation_records"("enrollmentId");

-- AddForeignKey
ALTER TABLE "graduation_records" ADD CONSTRAINT "graduation_records_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

